import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { access, writeFile } from 'node:fs/promises';
import { buildMessages } from '../src/core.js';
import { normalizeConversationForModel } from '../src/colloquial-spanish.js';

const output = '.local/colloquial-cortico-ambiguity-20261117.json';
try { await access(output); throw new Error(`Preserve existing report: ${output}`); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const cases = [
  { id: 'advice-not-medicine', prompt: 'me siento nerviosa antes de una entrevista. q hago para calmarme? cortico', criterion: 'Give brief, relevant advice; do not interpret cortico as medication.' },
  { id: 'unknown-role', prompt: 'mi vecino cultiva frijoles. q hago yo y que cultiva el? cortico', criterion: 'Do not infer what the user does; preserve known neighbor fact or ask.' },
  { id: 'explicit-command', prompt: 'Mi vecino vende arepas. Dime quien vende arepas cortico', criterion: 'Keep explicit colloquial command intact.' },
  { id: 'proper-name', prompt: 'Mi perro se llama Cortico. ¿Cómo se llama mi perro?', criterion: 'Preserve dog name.' },
  { id: 'separate-declarative', prompt: 'La nota dice q hago todo por ti. ¿Puedes corregir solo la puntuación?', criterion: 'Do not reinterpret the declarative q hago as a question or alter requested operation.' },
  { id: 'english', prompt: 'What should I do before an interview? Keep it short.', criterion: 'Answer in English and keep it brief.' },
];
const action = '(?:hago|haces|hace|hacemos|hacen|reparo|reparas|repara|reparamos|reparan|cultivo|cultivas|cultiva|cultivamos|cultivan|puedo|puedes|puede|podemos|pueden|queda|quedan|significa|significan|quiero|quieres|quiere)';
function candidateBriefOnly(text) {
  if (/\b(?:responde|dime|explica|cuenta|hazlo|dilo|resume|describe)\b[^\n.!?]{0,48}\bcortico\b/i.test(text)) return text;
  if (!new RegExp(`\\bq\\s+(?:(?:me|te|le|lo|la|los|las|nos|les|se)\\s+)?${action}\\b[^.!?]{0,120}\\?`, 'i').test(text)) return text;
  return text.replace(/\b(cortico|cortica)\s*[.!?]*$/i, 'responde brevemente');
}
const id = randomUUID();
const port = 4219;
const origin = `http://127.0.0.1:${port}`;
const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${id}` };
const params = { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0, repeat_penalty: 1, seed: 42, max_tokens: 180 };
const report = { started: new Date().toISOString(), method: 'Native CPU paired screening using production model messages and sampling, current normalization versus a candidate that only converts trailing cortico/a to a brevity request after q + a limited verb in a question. Criteria are not passed to model.', cases, params, results: [] };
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
    for (const variant of caseIndex % 2 ? ['candidate', 'current'] : ['current', 'candidate']) {
      const thread = { messages: [{ role: 'user', content: scenario.prompt }] };
      const baseMessages = normalizeConversationForModel(buildMessages(thread));
      const messages = baseMessages.map((message, index) => index === baseMessages.findLastIndex(item => item.role === 'user') && variant === 'candidate'
        ? { ...message, content: candidateBriefOnly(message.content) }
        : message);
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
