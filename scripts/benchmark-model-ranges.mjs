import { MODELS } from '../src/catalog.js';

const model = MODELS.find(item => item.id === 'qwen3-4b');
const unit = 1024 * 1024;
const sampleBytes = 32 * unit;

async function makeSignedUrl(offset) {
  const endpoint = new URL(model.resumeResolver);
  endpoint.searchParams.set('offset', String(offset));
  const response = await fetch(endpoint, { cache: 'no-store' });
  if (!response.ok) throw Error(`Resume resolver returned HTTP ${response.status}.`);
  const payload = await response.json();
  if (payload.offset !== offset || typeof payload.url !== 'string') throw Error('Resume resolver returned an invalid range URL.');
  return payload.url;
}

async function readRange(offset, length) {
  const end = offset + length - 1;
  const url = await makeSignedUrl(offset);
  const response = await fetch(url, { cache: 'no-store', headers: { Range: `bytes=${offset}-${end}` } });
  const contentRange = response.headers.get('content-range') || '';
  if (response.status !== 206 || contentRange !== `bytes ${offset}-${end}/${model.bytes}`) {
    await response.body?.cancel();
    throw Error(`Range ${offset}-${end} returned HTTP ${response.status} (${contentRange || 'no Content-Range'}).`);
  }
  const reader = response.body.getReader();
  let received = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
    }
  } finally {
    try { reader.releaseLock(); } catch {}
  }
  if (received !== length) throw Error(`Range ${offset}-${end} delivered ${received} bytes; expected ${length}.`);
  return received;
}

async function measure(label, transfers) {
  const started = performance.now();
  const lengths = await Promise.all(transfers.map(([offset, length]) => readRange(offset, length)));
  const seconds = (performance.now() - started) / 1000;
  const bytes = lengths.reduce((sum, length) => sum + length, 0);
  return { label, requests: transfers.length, bytes, seconds: Number(seconds.toFixed(2)), megabytesPerSecond: Number((bytes / unit / seconds).toFixed(2)) };
}

const variants = [1, 2, 4].map(concurrency => [
  concurrency === 1 ? 'single-range' : `${concurrency}-parallel-ranges`,
  Array.from({ length: concurrency }, (_, index) => [index * sampleBytes / concurrency, sampleBytes / concurrency]),
]);
const order = process.argv.includes('--reverse') ? variants.reverse() : variants;
const samples = [];
for (const [label, transfers] of order) samples.push(await measure(label, transfers));
console.log(JSON.stringify({ modelBytes: model.bytes, measuredBytesPerRun: sampleBytes, samples }, null, 2));
