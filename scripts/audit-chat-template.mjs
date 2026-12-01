import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { randomUUID, createHash } from 'node:crypto';

const revision = 'cdbee75f17c01a7cc42f958dc650907174af0554';
const source = `https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507/resolve/${revision}/tokenizer_config.json`;
const response = await fetch(source);
if (!response.ok) throw Error(`Tokenizer config HTTP ${response.status}`);
const config = await response.json();
const key = randomUUID();
const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
const origin = 'http://127.0.0.1:4199';
const server = spawn('.local/llama-b10809/llama-server.exe', ['-m', '.local/qwen3-4b-q4.gguf', '--host', '127.0.0.1', '--port', '4199', '--api-key', key, '-c', '8192', '-t', '4', '-ngl', '0', '--parallel', '1', '--jinja'], { windowsHide: true, stdio: ['ignore', 'ignore', 'ignore'] });
let spawnError;
server.on('error', e => { spawnError = e; });
try {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (spawnError) throw spawnError;
    if (server.exitCode !== null) throw Error('Server exited');
    if (await fetch(`${origin}/health`, { headers }).then(r => r.ok).catch(() => false)) { ready = true; break; }
    await new Promise(r => setTimeout(r, 500));
  }
  if (!ready) throw Error('Model load timeout');
  const props = await fetch(`${origin}/props`, { headers }).then(r => r.json());
  const messages = [{ role: 'system', content: 'Eres un asistente.' }, { role: 'user', content: 'Hola' }];
  const applied = await fetch(`${origin}/apply-template`, { method: 'POST', headers, body: JSON.stringify({ messages, add_generation_prompt: true, chat_template_kwargs: { enable_thinking: false } }) }).then(r => r.json());
  const digest = text => createHash('sha256').update(text).digest('hex');
  const report = { source, revision, embedded: props.chat_template, official: config.chat_template, applied, embeddedSha256: digest(props.chat_template), officialSha256: digest(config.chat_template), equal: props.chat_template === config.chat_template };
  await writeFile('.local/chat-template-audit.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} finally {
  if (server.exitCode === null && !spawnError) { const exited = new Promise(r => server.once('exit', r)); server.kill(); await exited; }
}
