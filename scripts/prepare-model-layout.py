"""Derive and verify zero-copy GGUF slices from llama-gguf-split output."""
import hashlib
import json
from pathlib import Path
from gguf import GGUFReader

root = Path(__file__).resolve().parent.parent
source = root / '.local/qwen3-4b-q4.gguf'
expected = '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e'
with source.open('rb') as f:
    assert hashlib.file_digest(f, 'sha256').hexdigest() == expected
original = GGUFReader(str(source))
tensors = {t.name: t for t in original.tensors}
output = root / 'model-layout'
output.mkdir(exist_ok=True)
headers = bytearray()
shards = []
seen = set()
for path in sorted((root / '.local/qwen3-split').glob('guardian-*.gguf')):
    reader = GGUFReader(str(path))
    with path.open('rb') as f:
        header = f.read(reader.data_offset)
    shard = {'headerOffset': len(headers), 'headerBytes': len(header), 'bytes': path.stat().st_size, 'segments': []}
    headers.extend(header)
    position = len(header)
    digest = hashlib.sha256(header)
    with source.open('rb') as f:
        for tensor in reader.tensors:
            old = tensors[tensor.name]
            assert tensor.name not in seen and old.n_bytes == tensor.n_bytes
            assert old.tensor_type == tensor.tensor_type and list(old.shape) == list(tensor.shape)
            seen.add(tensor.name)
            padding = int(tensor.data_offset) - position
            assert 0 <= padding < 32
            digest.update(bytes(padding))
            segment = {'offset': int(old.data_offset), 'bytes': int(old.n_bytes), 'padding': padding}
            shard['segments'].append(segment)
            f.seek(segment['offset'])
            remaining = segment['bytes']
            while remaining:
                chunk = f.read(min(remaining, 4 * 1024 * 1024))
                assert chunk
                digest.update(chunk)
                remaining -= len(chunk)
            position = int(tensor.data_offset + tensor.n_bytes)
    assert position == shard['bytes']
    with path.open('rb') as f:
        assert digest.hexdigest() == hashlib.file_digest(f, 'sha256').hexdigest()
    shard['sha256'] = digest.hexdigest()
    shards.append(shard)
assert len(shards) == 5 and seen == set(tensors)
(output / 'headers.bin').write_bytes(headers)
manifest = {'sourceSHA256': expected, 'sourceBytes': source.stat().st_size,
            'headersSHA256': hashlib.sha256(headers).hexdigest(), 'shards': shards}
(output / 'layout.json').write_text(json.dumps(manifest, separators=(',', ':')), encoding='utf-8')
print(f'Verified {len(seen)} unchanged tensors in {len(shards)} shards; {len(headers)} header bytes')
