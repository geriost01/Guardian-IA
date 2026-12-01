import { Wllama } from '@wllama/wllama';
import { buildMessages } from '../src/core.js';
import { completeWithGuard } from '../src/completion-guard.js';
import { compactSystem } from './compact-system.mjs';
import { formatConversation } from '../src/conversation-format.js';
import { answerWithCalculator, completionAccumulator } from './evaluation-calculator.mjs';
import { probeGpu } from '../src/gpu-support.js';
import { withDeadline } from '../src/model-loading.js';

const $ = id => document.getElementById(id);
let runtime, controller, busy = false;
const thread = { messages: [] };
let events = [];
try { const saved = JSON.parse(localStorage.getItem('guardian-manual-evaluation') || '[]'); if (Array.isArray(saved)) events = saved; } catch {}
const session = crypto.randomUUID();
const log = event => {
  events.push({ at: new Date().toISOString(), session, ...event });
  $('diagnostics').textContent = JSON.stringify(events, null, 2);
  try { localStorage.setItem('guardian-manual-evaluation', JSON.stringify(events)); } catch { console.warn('No se pudo guardar el registro de pruebas.'); }
};
const profileLabel = document.createElement('label');
profileLabel.textContent = 'Instrucciones ';
const profile = document.createElement('select');
profile.id = 'profile';
for (const [value, text] of [['current', 'Actuales'], ['compact', 'Compactas (experimental)'], ['calculator', 'Calculadora (experimental)']]) {
  const option = document.createElement('option'); option.value = value; option.textContent = text; profile.append(option);
}
profileLabel.append(profile); $('load').before(profileLabel);
const batchLabel = document.createElement('label'); batchLabel.textContent = 'Procesamiento inicial ';
const batch = document.createElement('select'); batch.id = 'batch';
for (const [value, text] of [['64', 'Micro-lote 64 (actual)'], ['32', 'Micro-lote 32 (experimental)'], ['128', 'Micro-lote 128 (experimental)'], ['256', 'Micro-lote 256 (experimental)']]) {
  const option = document.createElement('option'); option.value = value; option.textContent = text; batch.append(option);
}
batchLabel.append(batch); $('load').before(batchLabel);
const threadsLabel = document.createElement('label'); threadsLabel.textContent = 'Hilos CPU ';
const threads = document.createElement('select'); threads.id = 'threads';
for (const count of [4, 6, 2, 1]) {
  const option = document.createElement('option'); option.value = String(count); option.textContent = String(count); threads.append(option);
}
threadsLabel.append(threads); $('load').before(threadsLabel);
log({ event:'session-start' });
const state = text => { $('status').textContent = text; };
function controls() {
  $('load').disabled = busy;
  $('file').disabled = busy;
  $('backend').disabled = busy;
  profile.disabled = busy;
  batch.disabled = busy;
  threads.disabled = busy;
  $('send').disabled = busy || !runtime;
  $('reset').disabled = busy;
  $('stop').disabled = !controller;
}
$('load').onclick = async () => {
  const file = $('file').files[0];
  if (!file || busy) return;
  busy = true; controls(); state('Cargando');
  const start = performance.now();
  try {
    log({event:'environment',isolated:crossOriginIsolated,logicalCPUs:navigator.hardwareConcurrency,jspi:typeof WebAssembly.Suspending==='function',gpu:await probeGpu(navigator.gpu)});
    await runtime?.exit();
    runtime = new Wllama({ default: '/runtime/wllama.wasm' }, { logger: { log() {}, debug() {}, info() {}, warn: console.warn, error: console.error } });
    runtime.setCompat({ wasm: '/runtime/compat/wllama.wasm', worker: '/runtime/compat/wllama.js' });
    const params = { n_ctx:8192, n_batch:batch.value === '256' ? 512 : 128, n_ubatch:Number(batch.value), n_threads:Number(threads.value), n_parallel:1, n_gpu_layers:$('backend').value === 'gpu' ? 99 : 0, jinja:true, ctx_shift:false, flash_attn:true, cache_type_k:'q8_0', cache_type_v:'q8_0', default_template_kwargs:{enable_thinking:false} };
    await withDeadline(()=>runtime.loadModel([file], params), 90000, 'La carga de prueba excedio 90 segundos.');
    log({ event:'loaded', file:file.name, bytes:file.size, milliseconds:Math.round(performance.now()-start), params, runtime:Wllama.getLibllamaVersion(), context:runtime.getLoadedContextInfo() });
    state('Listo');
  } catch (error) { log({ event:'load-error', error:error.message }); await runtime?.exit(); runtime = null; state('Error de carga'); }
  finally { busy = false; controls(); }
};
$('reset').onclick = () => { thread.messages = []; $('conversation').textContent = ''; state(runtime ? 'Listo' : 'Sin modelo'); };
$('stop').onclick = () => controller?.abort();
$('form').onsubmit = async event => {
  event.preventDefault();
  const text = $('prompt').value.trim();
  if (!text || !runtime || busy) return;
  thread.messages.push({ role:'user', content:text });
  const request = document.createElement('p'); request.textContent = `Usuario: ${text}`; $('conversation').append(request);
  const answer = document.createElement('p'); $('conversation').append(answer);
  $('prompt').value = '';
  controller = new AbortController(); busy = true; controls(); state('Generando');
  const start = performance.now(); let content = '', firstTokenMs = null, finishReason = '', usage, timings;
  const messages = formatConversation(buildMessages(thread));
  if (profile.value === 'compact') messages[0].content = compactSystem;
  log({ event:'request', profile:profile.value, prompt:text, messages });
  const options = { messages, max_tokens:700, seed:42, temperature:0.2, top_p:0.9, top_k:20, min_p:0, repeat_penalty:1, chat_template_kwargs:{enable_thinking:false}, cache_prompt:true, return_progress:true };
  try {
    if (profile.value === 'calculator') {
      const run = await answerWithCalculator(messages, async request => {
        const collector = completionAccumulator();
        await completeWithGuard(runtime, { ...options, ...request }, chunk => {
          collector.accept(chunk);
          const progress = chunk.prompt_progress;
          if (progress?.total > 0) state(`Leyendo contexto: ${Math.round(100 * progress.processed / progress.total)} %`);
          const delta = chunk.choices?.[0]?.delta;
          if (delta?.tool_calls?.length) state('Calculando');
          if (delta?.content) {
            if (firstTokenMs === null) firstTokenMs = Math.round(performance.now() - start);
            answer.textContent = `Guardián: ${collector.result().choices[0].message.content}`;
          }
        }, { signal: controller.signal, onReset: () => { runtime = null; } });
        return collector.result();
      });
      content = run.response.choices[0].message.content;
      finishReason = run.response.choices[0].finish_reason;
      answer.textContent = `Guardián: ${content}`;
      thread.messages.push({ role: 'assistant', content, truncated: finishReason === 'length' });
      log({ event: 'answer', profile: profile.value, prompt: text, content, firstTokenMs, milliseconds: Math.round(performance.now() - start), finishReason, toolTrace: run.trace, messages });
      state('Listo');
      return;
    }
    await completeWithGuard(runtime, options, chunk => {
      timings = chunk.timings || timings;
      const delta = chunk.choices?.[0]?.delta?.content || '';
      if (delta && firstTokenMs === null) firstTokenMs = Math.round(performance.now()-start);
      content += delta;
      answer.textContent = `Guardián: ${content}`;
      finishReason = chunk.choices?.[0]?.finish_reason || finishReason;
      usage = chunk.usage || usage;
    }, { signal:controller.signal, onReset:() => { runtime = null; } });
    thread.messages.push({ role:'assistant', content, truncated:finishReason === 'length' });
    log({ event:'answer', prompt:text, content, firstTokenMs, milliseconds:Math.round(performance.now()-start), finishReason, usage, timings, messages });
    state('Listo');
  } catch (error) {
    if (content) thread.messages.push({ role:'assistant', content, stopped:true });
    log({ event:'generation-error', prompt:text, content, firstTokenMs, milliseconds:Math.round(performance.now()-start), error:error.message, name:error.name });
    state(runtime ? 'Detenido' : 'Motor descargado de RAM');
  } finally { controller = null; busy = false; controls(); }
};
controls();
