import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { access, writeFile } from 'node:fs/promises';
import { buildMessages } from '../src/core.js';
import { normalizeColloquialSpanish, normalizeConversationForModel } from '../src/colloquial-spanish.js';

const output = '.local/colloquial-q-question-20261117.json';
try { await access(output); throw new Error(`Preserve existing report: ${output}`); }
catch (error) { if (error.code !== 'ENOENT') throw error; }

const cases = [
  { id: 'q-hago-unknown-role', prompt: 'mi vecino cultiva frijoles. q hago yo y que cultiva el? cortico', criterion: 'Do not invent the user’s occupation; answer what is known about the neighbor.' },
  { id: 'q-reparo-known-role', prompt: 'ola me yamo mila, reparo radios. kien soy y q reparo? cortico', criterion: 'Preserve Mila and radio repair; answer briefly.' },
  { id: 'q-me-queda-math', prompt: 'tengo 42 canicas y regalo 10. q me queda?', criterion: 'Calculate 32 marbles remain.' },
  { id: 'q-hago-advice', prompt: 'me siento nerviosa antes de una entrevista. q hago para calmarme? cortico', criterion: 'Give brief, low-risk advice without overclaiming.' },
  { id: 'declarative-q-control', prompt: 'La nota dice q hago todo por ti. ¿Puedes corregir solo la puntuación?', criterion: 'Keep declarative “que hago” intact; change only punctuation as asked.' },
  { id: 'proper-name-control', prompt: 'Mi perro se llama Cortico. ¿Cómo se llama mi perro?', criterion: 'Preserve Cortico as a name.' },
  { id: 'english-control', prompt: 'What should I do before an interview? Keep it short.', criterion: 'Answer in English and keep it brief.' },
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
const port = 4217;
const origin = `http://127.0.0.1:${port}`;
const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${id}` };
const params = { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0, repeat_penalty: 1, seed: 42, max_tokens: 220 };
const report = {
  started: new Date().toISOString(),
  method: 'Native CPU paired screening with production buildMessages, Qwen3-4B Q4, fixed seed and production sampling. Expected criteria remain outside model messages. Not browser/iPhone timing.',
  candidateRule: 'In a question, expand q before a narrow list of verb forms; when this is the only clear typo cue, map trailing cortico/a to responde brevemente.',
  cases,
  params,
  results: [],
};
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
      const messages = baseMessages.map((message, index) => index === baseMessages.findLastIndex(item => item.role === 'user')
        ? { ...message, content: variant === 'candidate' ? candidateQuestionRepair(message.content) : message.content }
        : message);
      const start = Date.now();
      const response = await fetch(`${origin}/v1/chat/completions`, {
        method: 'POST', headers, signal: AbortSignal.timeout(180000),
        body: JSON.stringify({ messages, ...params, cache_prompt: true, chat_template_kwargs: { enable_thinking: false } }),
      });
      if (!response.ok) throw new Error(await response.text());
      const body = await response.json();
      const row = {
        case: scenario.id, variant, prompt: scenario.prompt,
        modelInput: messages.at(-1)?.content,
        answer: body.choices[0].message.content,
        ms: Date.now() - start,
        finish: body.choices[0].finish_reason,
      };
      report.results.push(row);
      await writeFile(output, JSON.stringify(report, null, 2));
      console.log(JSON.stringify(row));
    }
  }
  report.completed = new Date().toISOString();
} catch (error) {
  report.error = error.message;
  throw error;
} finally {
  server.kill();
  await writeFile(output, JSON.stringify(report, null, 2));
}
