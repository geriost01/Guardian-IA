import layout from '../model-layout/layout.json' with { type: 'json' };

const integer = n => Number.isSafeInteger(n) && n >= 0;

export function assembleModelShards(blob, manifest, headers) {
  if (blob.size !== manifest.sourceBytes) throw Error('El modelo guardado no tiene el tamano esperado.');
  return manifest.shards.map((shard, index) => {
    if (![shard.headerOffset, shard.headerBytes, shard.bytes].every(integer) || shard.bytes >= 2 ** 31 ||
        shard.headerOffset + shard.headerBytes > headers.byteLength) throw Error('Cabecera de modelo invalida.');
    const parts = [headers.subarray(shard.headerOffset, shard.headerOffset + shard.headerBytes)];
    for (const segment of shard.segments) {
      if (![segment.offset, segment.bytes, segment.padding].every(integer) || segment.padding >= 32 ||
          segment.offset + segment.bytes > blob.size) throw Error('Fragmento de modelo invalido.');
      if (segment.padding) parts.push(new Uint8Array(segment.padding));
      parts.push(blob.slice(segment.offset, segment.offset + segment.bytes));
    }
    // Blob slices retain the downloaded file; never materialize the 2.5 GB model in JS.
    const file = new File(parts, `model-${String(index + 1).padStart(5, '0')}-of-${String(manifest.shards.length).padStart(5, '0')}.gguf`);
    if (file.size !== shard.bytes) throw Error('El fragmento del modelo esta incompleto.');
    return file;
  });
}

export async function prepareModelShards(blob, model, { signal } = {}) {
  signal?.throwIfAborted();
  if (model.sha256 !== layout.sourceSHA256 || model.bytes !== layout.sourceBytes) throw Error('El modelo no coincide con su formato compatible.');
  const response = await fetch(new URL('runtime/model-headers.bin', document.baseURI), { signal });
  if (!response.ok) throw Error('No se pudo abrir el formato compatible del modelo. Actualiza Guardian con conexion.');
  const headers = new Uint8Array(await response.arrayBuffer());
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', headers)), n => n.toString(16).padStart(2, '0')).join('');
  if (hash !== layout.headersSHA256) throw Error('La verificacion del formato compatible fallo. Actualiza Guardian con conexion.');
  signal?.throwIfAborted();
  return assembleModelShards(blob, layout, headers);
}
