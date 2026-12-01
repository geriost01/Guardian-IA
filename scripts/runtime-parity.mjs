import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { buildMessages } from '../src/core.js';

export const parityRequests = [
  [{ role: 'user', content: 'Soy Renata y hago ceramica. Mi prima Silvia trabaja en un hospital. Confirma solo quien hace cada cosa.' }],
  [
    { role: 'user', content: 'Soy Arturo y dibujo mapas. Mi prima Maite estudia violin.' },
    { role: 'assistant', content: 'Arturo dibuja mapas y Maite estudia violin.' },
    { role: 'user', content: 'Redacta de mi parte un mensaje a Maite: el jueves llevo mis mapas a la feria.' },
    { role: 'assistant', content: 'Maite, el jueves llevo mis mapas a la feria.' },
    { role: 'user', content: 'Ya no redactes. Quien dibuja mapas, tu o yo? Que estudia mi prima? Responde corto.' },
  ],
  [{ role: 'user', content: 'Una cuchara de metal y otra de madera estan a 22 grados. Por que el metal se siente mas frio al tocarlo? Dos frases.' }],
].map(messages => ({
  messages: buildMessages({ messages }, [], { voice: true }),
  stream: false, temperature: 0, top_p: 0.9, top_k: 20, min_p: 0,
  repeat_penalty: 1, seed: 42, cache_prompt: false, max_tokens: 100,
  chat_template_kwargs: { enable_thinking: false },
}));

export async function runNativeParity(model, executable = '.local/llama-b10809/llama-server.exe', cacheType = 'q8_0') {
  if (!['q8_0', 'f16'].includes(cacheType)) throw Error('Unsupported parity cache type');
  const key = randomUUID();
  const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const origin = 'http://127.0.0.1:4197';
  const args = ['-m', model, '--host', '127.0.0.1', '--port', '4197', '--api-key', key,
    '-c', '8192', '-b', '128', '-ub', '64', '-t', '4', '-ngl', '0', '--parallel', '1',
    '--jinja', '-fa', 'on', '-ctk', cacheType, '-ctv', cacheType];
  const server = spawn(executable, args, { windowsHide: true });
  let logs = '', spawnError;
  server.stdout.on('data', b => { logs += b; });
  server.stderr.on('data', b => { logs += b; });
  server.on('error', e => { spawnError = e; });
  const json = async (path, body) => {
    const response = await fetch(origin + path, {
      headers, signal: AbortSignal.timeout(180000),
      ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) throw Error(`Native ${path}: ${response.status} ${await response.text()}`);
    return response.json();
  };
  const result = { cacheType, requests: parityRequests, responses: [], rendered: [] };
  try {
    let ready = false;
    for (let i = 0; i < 120; i++) {
      if (spawnError) throw spawnError;
      if (server.exitCode !== null) throw Error('Native parity server exited');
      if (await fetch(origin + '/health', { headers, signal: AbortSignal.timeout(1000) }).then(r => r.ok).catch(() => false)) { ready = true; break; }
      await new Promise(r => setTimeout(r, 500));
    }
    if (!ready) throw Error('Native parity load timeout');
    result.props = await json('/props');
    for (const request of parityRequests) {
      result.rendered.push(await json('/apply-template', { messages: request.messages, add_generation_prompt: true, chat_template_kwargs: request.chat_template_kwargs }));
      const response = await json('/v1/chat/completions', request);
      result.responses.push(response);
      console.log(JSON.stringify({ nativeParity: result.responses.length, answer: response.choices[0].message.content, finish: response.choices[0].finish_reason }));
    }
    return result;
  } finally {
    if (server.exitCode === null && !spawnError) {
      const exited = new Promise(r => server.once('exit', r));
      server.kill();
      await exited;
    }
    result.logs = logs.replaceAll(key, '[redacted]');
  }
}
