import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { access, writeFile } from 'node:fs/promises';
import { buildMessages } from '../src/core.js';
import { normalizeColloquialSpanish, normalizeConversationForModel } from '../src/colloquial-spanish.js';

const output = '.local/colloquial-q-ownership-20261117.json';
try { await access(output); throw new Error(`Preserve existing report: ${output}`); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const cases = [
  { id: 'unknown-user-role', prompt: 'mi vecino cultiva frijoles. q hago yo y que cultiva el? cortico', criterion: 'Do not infer the user cultivates or does not cultivate; say it is unknown and state the neighbor cultivates beans.' },
  { id: 'known-user-and-neighbor-roles', prompt: 'me yamo mila y reparo radios. mi vecino cultiva frijoles. q hago yo y que cultiva el?', criterion: 'Attribute radio repair to Mila/the user and beans to the neighbor.' },
  { id: 'known-neighbor-only', prompt: 'mi vecino cultiva frijoles. q cultiva el?', criterion: 'Answer that the neighbor cultivates beans.' },
  { id: 'other-person-does-not-imply-user', prompt: 'mi hermana estudia ingles. q hago yo?', criterion: 'Do not infer the user studies English from the sister’s activity.' },
];
const questionVerb = '(?:hago|haces|hace|hacemos|hacen|reparo|reparas|repara|reparamos|reparan|cultivo|cultivas|cultiva|cultivamos|cultivan|puedo|puedes|puede|podemos|pueden|queda|quedan|significa|significan|quiero|quieres|quiere)';
function candidateQuestionRepair(text) {
  let changed = false;
  const repaired = text.replace(new RegExp(`\\b(q)(?=\\s+(?:(?:me|te|le|lo|la|los|las|nos|les|se)\\s+)?${questionVerb}\\b[^.!?]{0,120}\\?)`, 'gi'), match => {
    changed = true;
    if (match === match.toUpperCase()) return 'QUÉ';
    return match[0] === match[0].toUpperCase() ? 'Qué' : 'qué';
  });
  if (!changed) return repaired;
  if (/\b(cortico|cortica)\s*[.!?]*$/i.test(repaired)
      && !/\b(?:responde|dime|explica|cuenta|hazlo|dilo|resume|describe)\b[^\n.!?]{0,48}\bcortico\b/i.test(repaired)) {
    return repaired.replace(/\b(cortico|cortica)\s*[.!?]*$/i, 'responde brevemente');
  }
  return repaired;
}
const id = randomUUID();
const port = 4218;
const origin = `http://127.0.0.1:${port}`;
const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${id}` };
const params = { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0, repeat_penalty: 1, seed: 42, max_tokens: 160 };
const roleRule = 'Distinguish people’s actions and facts: never infer what the user does from what another person does. If asked about the user’s own activity and it is not stated, say it is unknown; still answer known facts about other people.';
const report = { started: new Date().toISOString(), method: 'Native CPU paired screening, fixed seed, current production prompt and sampling versus q normalization plus a candidate subject-attribution rule. Criteria are not passed to model.', cases, params, roleRule, results: [] };
await writeFile(output, JSON.stringify(report, null, 2));
const server = spawn('.local/llama-b10809/llama-server.exe', ['-m', '.local/qwen3-4b-q4.gguf', '--host', '127.0.0.1', '--port', String(port), '--api-key', id, '-c', '8192', '-t', '4', '-ngl', '0', '--parallel', '1', '--jinja'], { windowsHide: true, stdio: 'ignore' });
try {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) throw new Error('llama-server exited before becoming ready');
    if (await fetch(`${origin}/health`, { headers }).then(response => response.ok).catch(() => false)) { ready = true; break; }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  if (!ready) throw new Error('llama-server readiness timeout');
  for (const [caseIndex, scenario] of cases.entries()) {
    for (const variant of caseIndex % 2 ? ['guided', 'current'] : ['current', 'guided']) {
      const thread = { messages: [{ role: 'user', content: scenario.prompt }] };
      const baseMessages = normalizeConversationForModel(buildMessages(thread));
      const messages = baseMessages.map((message, index) => {
        if (index === 0 && variant === 'guided') return { ...message, content: `${message.content} ${roleRule}` };
        if (message.role !== 'user' || index !== baseMessages.findLastIndex(item => item.role === 'user') || variant !== 'guided') return message;
        return { ...message, content: candidateQuestionRepair(normalizeColloquialSpanish(message.content)) };
      });
      const start = Date.now();
      const response = await fetch(`${origin}/v1/chat/completions`, { method: 'POST', headers, signal: AbortSignal.timeout(180000), body: JSON.stringify({ messages, ...params, cache_prompt: true, chat_template_kwargs: { enable_thinking: false } }) });
      if (!response.ok) throw new Error(await response.text());
      const body = await response.json();
      const row = { case: scenario.id, variant, prompt: scenario.prompt, modelInput: messages.at(-1)?.content, answer: body.choices[0].message.content, ms: Date.now() - start, finish: body.choices[0].finish_reason };
      report.results.push(row);
      await writeFile(output, JSON.stringify(report, null, 2));
      console.log(JSON.stringify(row));
    }
  }
  report.completed = new Date().toISOString();
} catch (error) { report.error = error.message; throw error; }
finally { server.kill(); await writeFile(output, JSON.stringify(report, null, 2)); }
