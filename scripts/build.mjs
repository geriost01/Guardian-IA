import { build } from 'esbuild';
import { mkdir, readFile, writeFile, cp, readdir, stat, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { extractKnowledge } from './extract-knowledge.mjs';
import { MODULES } from '../src/catalog.js';
import { wllamaCompatPatch } from './wllama-compat-patch.mjs';
const root = process.cwd(), out = path.join(root, 'dist');
await mkdir(out, { recursive: true });
const built = await build({ entryPoints: ['src/main.js', 'src/speech-worker.js', 'src/vault-worker.js', 'src/math-worker.js'], outdir: `${out}/assets`, bundle: true, splitting: true, format: 'esm', platform: 'browser', target: ['safari17'], minify: true, metafile: true, define: { 'process.env.NODE_ENV': '"production"' }, chunkNames: 'chunk-[hash]', entryNames: '[name]', plugins: [wllamaCompatPatch] });
const outputs = new Set(Object.keys(built.metafile.outputs).map(p => path.resolve(p)));
for (const file of await readdir(`${out}/assets`)) if (/^chunk-[A-Z0-9]+\.js$/.test(file)) {
  const target = path.resolve(out, 'assets', file);
  if (path.dirname(target) !== path.resolve(out, 'assets')) throw Error('Invalid build artifact path');
  if (!outputs.has(target)) await rm(target);
}
await cp('src/style.css', `${out}/assets/style.css`);
await cp('src/index.html', `${out}/index.html`);
for (const icon of ['icon-192.png', 'icon-512.png']) await cp(icon, `${out}/${icon}`);
await writeFile(`${out}/manifest.json`, JSON.stringify({ name: 'Guardián', short_name: 'Guardián', lang: 'es', start_url: './', scope: './', display: 'standalone', background_color: '#fafafa', theme_color: '#fafafa', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] }, null, 2));
const copies = [
  ['model-layout/headers.bin', 'runtime/model-headers.bin'],
  ['node_modules/@wllama/wllama/esm/wasm/wllama.wasm', 'runtime/wllama.wasm'],
  ['node_modules/@wllama/wllama-compat/wasm', 'runtime/compat'],
  ['node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'runtime/pdf.worker.min.mjs'],
  ['node_modules/tesseract.js/dist/worker.min.js', 'runtime/ocr/worker.min.js'],
];
for (const [source, target] of copies) { await mkdir(path.dirname(`${out}/${target}`), { recursive: true }); await cp(source, `${out}/${target}`, { recursive: true }); }
const ocrRequire = createRequire(import.meta.resolve('tesseract.js'));
const tesseractRoot = path.dirname(ocrRequire.resolve('tesseract.js-core'));
for (const file of ['tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm']) await cp(path.join(tesseractRoot, file), `${out}/runtime/ocr/${file}`);
// Resolve the runtime through Transformers' dependency because pnpm isolates transitive packages.
const hfRequire = createRequire(import.meta.resolve('@huggingface/transformers'));
const ortRoot = path.resolve(path.dirname(hfRequire.resolve('onnxruntime-web')), '..');
await mkdir(`${out}/runtime/ort`, { recursive: true });
for (const file of await readdir(`${ortRoot}/dist`)) if (/^ort-wasm.*\.(wasm|mjs)$/.test(file)) await cp(`${ortRoot}/dist/${file}`, `${out}/runtime/ort/${file}`);
const languagePath = `${out}/runtime/ocr/spa.traineddata.gz`;
if (!(await stat(languagePath).catch(() => null))) {
  const response = await fetch('https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/87416418657359cb625c412a48b6e1d6d41c29bd/spa.traineddata');
  if (!response.ok) throw Error('Could not download Spanish OCR data');
  await writeFile(languagePath, gzipSync(new Uint8Array(await response.arrayBuffer())));
}
await mkdir(`${out}/knowledge`, { recursive: true });
const base1 = JSON.parse(await readFile('guardian-base-consolidated-v74.json', 'utf8'));
const base2 = JSON.parse(await readFile('guardian-base-expansion-v75.json', 'utf8'));
const verified = JSON.parse(await readFile('guardian-verified-references.json', 'utf8'));
const legacyEntries = [...extractKnowledge(await readFile('guardian-source-knowledge-v1.js', 'utf8')), ...extractKnowledge(await readFile('data.js', 'utf8'))];
const seen = new Set();
const base = [...verified.entries, ...(base1.entries || []), ...(base2.entries || []), ...legacyEntries].filter(e => {
  if (!e.answer || /auto\d/.test(e.id) || seen.has(e.answer)) return false;
  seen.add(e.answer); return true;
});
const catalog = [];
for (const dir of await readdir('modules')) {
  const content = await readFile(`modules/${dir}/knowledge.jsonl`, 'utf8');
  const entries = content.split(/\r?\n/).filter(Boolean).map(l => JSON.parse(l));
  const delta = await readFile(`modules/${dir}/delta-v36.jsonl`, 'utf8').catch(() => '');
  const ids = new Set(entries.map(e => e.id));
  for (const line of delta.split(/\r?\n/).filter(Boolean)) { const e = JSON.parse(line); if (!ids.has(e.id) && e.answer) { entries.push(e); ids.add(e.id); } }
  const bytes = Buffer.from(JSON.stringify(entries));
  const source = MODULES.find(m => m.id === dir)?.name || dir;
  for (const entry of entries) if (entry.answer && !seen.has(entry.answer) && !/auto\d/.test(entry.id)) {
    seen.add(entry.answer); base.push({ ...entry, source });
  }
  await writeFile(`${out}/knowledge/${dir}.json`, bytes);
  catalog.push({ id: dir, bytes: bytes.length, entries: entries.length, sha256: createHash('sha256').update(bytes).digest('hex') });
}
await writeFile(`${out}/knowledge/catalog.json`, JSON.stringify(catalog));
await writeFile(`${out}/knowledge/base.json`, JSON.stringify(base));
const files = [];
async function walk(dir) { for (const f of await readdir(dir, { withFileTypes: true })) { const p = path.join(dir, f.name); if (f.isDirectory()) await walk(p); else files.push(path.relative(out, p).replaceAll('\\', '/')); } }
await walk(out);
const core = files.filter(f => !['service-worker.js', '_headers', 'release.json'].includes(f) && !f.startsWith('runtime/') && (!f.startsWith('knowledge/') || ['knowledge/base.json', 'knowledge/catalog.json'].includes(f)));
const lazy = await Promise.all(files.filter(f => f.startsWith('runtime/')).map(async file => ({
  path: file,
  revision: createHash('sha256').update(await readFile(`${out}/${file}`)).digest('hex').slice(0, 16),
})));
const coreBytes = (await Promise.all(core.map(async file => (await stat(`${out}/${file}`)).size))).reduce((sum, size) => sum + size, 0);
const lazyBytes = (await Promise.all(lazy.map(async file => (await stat(`${out}/${file.path}`)).size))).reduce((sum, size) => sum + size, 0);
const releaseHash = createHash('sha256');
for (const f of [...core, ...lazy.map(file => file.path)].sort()) releaseHash.update(await readFile(`${out}/${f}`));
releaseHash.update(await readFile('src/service-worker.js'));
releaseHash.update(await readFile('src/_headers'));
const version = releaseHash.digest('hex').slice(0, 12);
const sw = (await readFile('src/service-worker.js', 'utf8')).replace('__VERSION__', version).replace('__CORE__', JSON.stringify(core)).replace('__LAZY__', JSON.stringify(lazy));
await writeFile(`${out}/service-worker.js`, sw);
await writeFile(`${out}/release.json`, JSON.stringify({ version, builtAt: new Date().toISOString(), application: 'Guardián 2', coreAssets: core.length, coreBytes, lazyAssets: lazy.length, lazyBytes }));
await cp('src/_headers', `${out}/_headers`);
console.log(`Built Guadian ${version}; ${core.length} offline assets (${(coreBytes / 1048576).toFixed(1)} MiB shell), ${lazy.length} lazy assets (${(lazyBytes / 1048576).toFixed(1)} MiB runtimes), ${base.length} base entries.`);
