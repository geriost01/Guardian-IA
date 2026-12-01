import { access, readFile, writeFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { parityRequests, runNativeParity } from './runtime-parity.mjs';

const output = '.local/runtime-cache-precision.json';
try { await access(output); throw Error('Preserve the existing cache precision report'); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const baseline = JSON.parse(await readFile('.local/runtime-parity-matched.json'));
assert.deepEqual(baseline.native.requests, parityRequests);
const model = '.local/qwen3-4b-q4.gguf';
const hash = createHash('sha256');
for await (const bytes of createReadStream(model)) hash.update(bytes);
assert.equal(hash.digest('hex'), baseline.modelSha256);
const native = await runNativeParity(model, '.local/llama-b10663/llama-server.exe', 'f16');
assert.equal(native.props.build_info, baseline.native.props.build_info);
const comparisons = native.responses.map((response, i) => ({
  prompt: parityRequests[i].messages.at(-1).content,
  q8Answer: baseline.native.responses[i].choices[0].message.content,
  f16Answer: response.choices[0].message.content,
  sameText: response.choices[0].message.content === baseline.native.responses[i].choices[0].message.content,
  q8Finish: baseline.native.responses[i].choices[0].finish_reason,
  f16Finish: response.choices[0].finish_reason,
}));
await writeFile(output, JSON.stringify({
  method: 'Native CPU cache precision control, same fixed requests, weights and runtime. Not full-precision model weights; not browser performance or a general quality score.',
  baseline: '.local/runtime-parity-matched.json', modelSha256: baseline.modelSha256, native, comparisons,
}, null, 2));
console.log(JSON.stringify(comparisons));
