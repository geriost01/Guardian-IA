import { readFile, writeFile, access } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { parityRequests, runNativeParity } from './runtime-parity.mjs';

const output = '.local/runtime-parity-matched.json';
try { await access(output); throw Error('Preserve the existing matched-runtime report'); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const browser = JSON.parse(await readFile('.local/runtime-parity-chromium.json'));
assert.equal(browser.errors.length, 0);
assert.equal(browser.turns.length, parityRequests.length);
assert.deepEqual(browser.native.requests, parityRequests);
assert.equal(browser.runtime.version, 'b10663-83d855c');
const hash = createHash('sha256');
for await (const bytes of createReadStream(browser.model)) hash.update(bytes);
assert.equal(hash.digest('hex'), browser.sha256);
const native = await runNativeParity(browser.model, '.local/llama-b10663/llama-server.exe');
assert.match(native.props.build_info, /^b10663-83d855c/);
assert.equal(native.props.chat_template, browser.runtime.template);
const require = createRequire(import.meta.resolve('@huggingface/transformers'));
const { Template } = require('@huggingface/jinja');
const template = new Template(browser.runtime.template);
const comparisons = browser.turns.map((turn, i) => ({
  prompt: turn.prompt,
  sameRenderedTemplate: template.render({ messages: parityRequests[i].messages, add_generation_prompt: true, enable_thinking: false }) === native.rendered[i].prompt,
  nativePromptTokens: native.responses[i].usage.prompt_tokens,
  browserPromptTokens: turn.response.usage.prompt_tokens,
  sameText: native.responses[i].choices[0].message.content === turn.answer,
  nativeAnswer: native.responses[i].choices[0].message.content,
  browserAnswer: turn.answer,
  nativeFinish: native.responses[i].choices[0].finish_reason,
  browserFinish: turn.response.choices[0].finish_reason,
}));
await writeFile(output, JSON.stringify({
  method: 'Three fixed inputs. Same GGUF, library revision, requested cache precision and greedy sampling. Native CPU versus offline browser WASM; not a general quality score or a physical iPhone test.',
  browserReport: '.local/runtime-parity-chromium.json', modelSha256: browser.sha256,
  browserRuntime: browser.runtime.version, native, comparisons,
}, null, 2));
console.log(JSON.stringify(comparisons));
