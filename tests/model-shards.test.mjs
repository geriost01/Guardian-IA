import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { assembleModelShards } from '../src/model-shards.js';
import { patchWllama, wllamaCompatPatch } from '../scripts/wllama-compat-patch.mjs';
import { build } from 'esbuild';
import { loadWithFallback } from '../src/model-loading.js';

const fixture = () => ({ sourceBytes: 6, shards: [
  {headerOffset:0,headerBytes:1,bytes:4,segments:[{offset:0,bytes:2,padding:1}]},
  {headerOffset:1,headerBytes:1,bytes:3,segments:[{offset:4,bytes:2,padding:0}]},
] });

test('virtual shards retain exact source bytes and alignment without reading the full blob', async () => {
  const blob = new Blob(['abcdef']);
  blob.arrayBuffer = () => { throw Error('Must not materialize model'); };
  const shards = assembleModelShards(blob, fixture(), new Uint8Array([70,71]));
  assert.deepEqual(shards.map(s=>s.name), ['model-00001-of-00002.gguf','model-00002-of-00002.gguf']);
  assert.deepEqual([...new Uint8Array(await shards[0].arrayBuffer())], [70,0,97,98]);
  assert.equal(await shards[1].text(), 'Gef');
  assert.equal(blob.size, 6);
});

test('invalid layout never silently truncates a source slice or oversized wasm32 shard', () => {
  for (const change of [m=>m.sourceBytes++,m=>m.shards[0].bytes=2**31,m=>m.shards[0].headerBytes=99,
    m=>m.shards[0].segments[0].offset=-1,m=>m.shards[0].segments[0].bytes=99,
    m=>m.shards[0].segments[0].padding=32,m=>m.shards[0].bytes++]) {
    const manifest=fixture();change(manifest);
    assert.throws(()=>assembleModelShards(new Blob(['abcdef']),manifest,new Uint8Array([70,71])));
  }
});

test('GPU fallback retains every shard and all quality parameters', async () => {
  const shards=assembleModelShards(new Blob(['abcdef']),fixture(),new Uint8Array([70,71]));
  const calls=[];
  await loadWithFallback(()=>({async loadModel(files,params){calls.push({files,params});if(params.n_gpu_layers)throw Error('GPU');},async exit(){}}),shards,{n_gpu_layers:99,n_ctx:8192});
  assert.equal(calls[0].files,shards); assert.equal(calls[1].files,shards);
  assert.equal(calls[1].params.n_ctx,8192);
});

test('pinned runtime patch is applied exactly once and rejects upstream drift', async () => {
  const source=await readFile('node_modules/@wllama/wllama/esm/index.js','utf8');
  const patched=patchWllama(source);
  assert.ok(patched.includes('if (!loadResult.success) throw new Error('));
  const statement=patched.match(/getHeapU8\(\)\.set\(bytes, isCompat \? out_ptr >>> 0 : out_ptr\);/)[0];
  const copy=new Function('getHeapU8','bytes','out_ptr','isCompat',statement);
  const offsets=[]; const heap=()=>({set:(bytes,offset)=>offsets.push(offset)});
  for(const ptr of [0,2147483647,-2147483648,-1]) copy(heap,new Uint8Array(1),ptr,true);
  copy(heap,new Uint8Array(1),5000000000,false);
  assert.deepEqual(offsets,[0,2147483647,2147483648,4294967295,5000000000]);
  for (const pointer of ['inputPtr', 'outputPtr']) {
    const expression = `(isCompat ? Number(${pointer}) >>> 0 : Number(${pointer}))`;
    assert.ok(patched.includes(expression));
    const address = new Function(pointer, 'isCompat', `return ${expression}`);
    assert.equal(address(-996111312, true), 3298855984);
    assert.equal(address(-2147483648, true), 2147483648);
    assert.equal(address(5000000000n, false), 5000000000);
  }
  assert.throws(()=>patchWllama(patched),/no longer matches/);
  assert.throws(()=>patchWllama(''),/no longer matches/);
});

test('the production package entry contains both corrections, not only the probe ESM entry', async () => {
  const result = await build({ entryPoints: ['src/engine.js'], bundle: true, platform: 'browser',
    write: false, plugins: [wllamaCompatPatch] });
  const source = result.outputFiles[0].text;
  assert.ok(source.includes('getHeapU8().set(bytes, isCompat ? out_ptr >>> 0 : out_ptr);'));
  assert.ok(!source.includes('getHeapU8().set(bytes, out_ptr);'));
  assert.ok(source.includes('El motor no pudo cargar el modelo. La descarga se conserva.'));
  assert.ok(source.includes('isCompat ? Number(outputPtr) >>> 0 : Number(outputPtr)'));
  assert.ok(source.includes('isCompat ? Number(inputPtr) >>> 0 : Number(inputPtr)'));
  await assert.rejects(build({ stdin: { contents: 'export const empty=1' }, write: false,
    logLevel: 'silent', plugins: [wllamaCompatPatch] }), /Both Guardian Wllama corrections/);
});
