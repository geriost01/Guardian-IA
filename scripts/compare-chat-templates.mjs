import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.resolve('@huggingface/transformers'));
const { Template } = require('@huggingface/jinja');
const audit = JSON.parse(await readFile('.local/chat-template-audit.json'));
const evaluation = JSON.parse(await readFile('.local/turn-boundary-comparison.json'));
const embedded = new Template(audit.embedded), official = new Template(audit.official);
const render = (template, messages) => template.render({ messages, add_generation_prompt: true, enable_thinking: false });
const probe = [{ role: 'system', content: 'Eres un asistente.' }, { role: 'user', content: 'Hola' }];
assert.equal(render(embedded, probe), audit.applied.prompt, 'JS renderer must match the native template probe');
const cases = evaluation.results.map(r => ({ name: r.name, seed: r.seed, variant: r.variant, identical: render(embedded, r.messages) === render(official, r.messages) }));
const result = { embeddedSha256: audit.embeddedSha256, officialSha256: audit.officialSha256, nativeProbeMatches: true, checked: cases.length, different: cases.filter(c => !c.identical).length, cases };
await writeFile('.local/chat-template-comparison.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result));
