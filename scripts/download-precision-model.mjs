import { stat, rename } from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createHash } from 'node:crypto';

const ministral = process.argv.includes('--ministral');
const path = ministral ? '.local/ministral3-3b-q4.gguf' : '.local/qwen3-4b-q5.gguf';
const bytes = ministral ? 2146497824 : 2889513696;
const expected = ministral ? 'fd46fc371ff0509bfa8657ac956b7de8534d7d9baaa4947975c0648c3aa397f4' : '66713ce35a58a82fe87642d4ec13425bf9b9a46800fff5c49a665ef5701439dc';
const url = ministral ? 'https://huggingface.co/unsloth/Ministral-3-3B-Instruct-2512-GGUF/resolve/7564922f37fa5bbb62b87f09a55c12f1f91d7a6a/Ministral-3-3B-Instruct-2512-Q4_K_M.gguf' : 'https://huggingface.co/bartowski/Qwen_Qwen3-4B-Instruct-2507-GGUF/resolve/ae44f08e1392f39c0e474af10c3ff8355c8b6688/Qwen_Qwen3-4B-Instruct-2507-Q5_K_M.gguf';
const exists = await stat(path).catch(e => { if (e.code === 'ENOENT') return null; throw e; });
if (!exists) {
  const partial = `${path}.part`;
  let offset = (await stat(partial).catch(e => { if (e.code === 'ENOENT') return null; throw e; }))?.size || 0;
  if (offset > bytes) throw Error('Partial file exceeds the expected model size');
  if (offset < bytes) {
    const response = await fetch(url, { headers: offset ? { Range: `bytes=${offset}-` } : {}, signal: AbortSignal.timeout(1800000) });
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    if (response.status === 206) {
      const range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') || '');
      if (!range || Number(range[1]) !== offset || Number(range[3]) !== bytes) throw Error('Unexpected resume range');
    } else if (response.status === 200) offset = 0;
    else throw Error(`Unexpected response status ${response.status}`);
    let loaded = offset, last = 0;
    console.log(`Downloading ${path} from byte ${offset} of ${bytes}`);
    const source = Readable.fromWeb(response.body);
    source.on('data', chunk => {
      loaded += chunk.length;
      if (Date.now() - last > 10000) { console.log(`${loaded}/${bytes}`); last = Date.now(); }
    });
    await pipeline(source, createWriteStream(partial, { flags: offset ? 'a' : 'w' }));
  }
  if ((await stat(partial)).size !== bytes) throw Error('Incomplete candidate download');
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(partial)) hash.update(chunk);
  if (hash.digest('hex') !== expected) throw Error('Candidate SHA-256 mismatch; partial file retained for inspection');
  await rename(partial, path);
} else {
  if (exists.size !== bytes) throw Error('Unexpected size of existing candidate');
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  if (hash.digest('hex') !== expected) throw Error('Existing candidate SHA-256 mismatch');
}
console.log(`Verified ${path}: ${expected}`);
