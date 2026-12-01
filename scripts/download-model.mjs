import { mkdir, stat } from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { createHash } from 'node:crypto';
import { MODELS } from '../src/catalog.js';
const model = MODELS.find(m => m.id === process.argv[2]) || MODELS[0];
await mkdir('.local', { recursive: true });
const path = `.local/${model.id}.gguf`;
if ((await stat(path).catch(() => null))?.size !== model.bytes) {
  console.log(`Downloading ${model.name}: ${model.bytes} bytes`);
  const response = await fetch(model.url);
  if (!response.ok) throw Error(`HTTP ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(path));
}
const hash = createHash('sha256');
for await (const chunk of createReadStream(path)) hash.update(chunk);
if (hash.digest('hex') !== model.sha256) throw Error('SHA256 mismatch');
console.log(`Verified ${path}`);
