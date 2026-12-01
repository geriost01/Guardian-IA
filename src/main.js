import { createIcons, icons } from 'lucide';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { LocalEngine } from './engine.js';
import { MODELS, MODULES, VOICE_REVISION, formatBytes } from './catalog.js';
import { recoverInterruptedActivation } from './activation-recovery.js';
import { activationProgressText } from './activation-progress.js';
import { KnowledgeIndex } from './core.js';
import { db, readAll, write, remove, newThread, migrateLegacy } from './storage.js';
import { loadKnowledge } from './modules.js';
import { storageHealth } from './storage-health.js';
import { readAttachment } from './documents.js';
import { VoiceSession } from './voice.js';
import { responseMetrics, responseTimingText } from './performance-report.js';
import { recoverResponses, responseCheckpoint } from './response-recovery.js';
import { shouldPauseWhenHidden } from './operation-lifecycle.js';
import { installMessenger } from './messaging/ui.js';
import { modelStatusLabel } from './model-status-label.js';
import { storageUsageDescription } from './storage-usage-description.js';
import { createDownloadRateEstimator, formatDownloadRemaining } from './download-rate.js';

const $ = s => document.querySelector(s);
const engine = new LocalEngine();
$('#install-banner span').textContent = `Modelo Guardián · ${formatBytes(MODELS[0].bytes)}`;
for (const control of document.querySelectorAll('button, textarea, input')) control.disabled = true;
let threads = [], active, index = new KnowledgeIndex(), installedModels = [], installedModules = [], settings = {}, generating = null, downloading = null, voiceInstalled = false, voiceInstalling = false, fileJobs = 0;
let downloadsRefreshRevision = 0;
const downloadRate = createDownloadRateEstimator();
async function hasVoiceCache() {
  const urls = settings['voice-files'];
  if (!Array.isArray(urls) || urls.length < 4 || !urls.every(u => u.includes(VOICE_REVISION))) return false;
  const cache = await caches.open('transformers-cache');
  for (const url of urls) if (!(await cache.match(url))) return false;
  return true;
}
const drafts = new Map();
const draft = () => { if (!drafts.has(active.id)) drafts.set(active.id, { text: '', attachments: [] }); return drafts.get(active.id); };
const escape = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = name => `<i data-lucide="${name}"></i>`;
const refreshIcons = () => createIcons({ icons });
let toastTimer;
function toast(text) { $('#toast').textContent = text; $('#toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 5500); }
const safe = fn => async (...args) => { try { await fn(...args); } catch (e) { if (e?.name === 'AbortError') return; console.error(e); toast(e.message || 'No se pudo completar la operación.'); } };
async function saveThread(thread) { thread.updatedAt = Date.now(); try { await write('threads', thread); } catch (e) { toast('No se pudo guardar la conversación. Exporta una copia y revisa el espacio disponible.'); throw e; } }
function drawer(open) { document.body.classList.toggle('drawer-open', open); $('#scrim').hidden = !open; }
function setActive(thread) { if (active) draft().text = $('#input').value; active = thread; settings['active-thread'] = thread.id; write('settings', { id: 'active-thread', value: thread.id }).catch(() => {}); $('#input').value = draft().text; render(); drawer(false); }
function renderThreads() {
  const query = $('#search-chats').value.toLowerCase();
  const filtered = [...threads].sort((a, b) => b.updatedAt - a.updatedAt).filter(t => t.title.toLowerCase().includes(query) || t.messages.some(m => m.content?.toLowerCase().includes(query)));
  $('#threads').innerHTML = filtered.map(t => `<div class="thread ${t.id === active?.id ? 'active' : ''}"><button data-thread="${escape(t.id)}" ${t.id === active?.id ? 'aria-current="page"' : ''}><span class="thread-title">${escape(t.title)}</span></button><button class="delete-thread" data-delete="${escape(t.id)}" title="Eliminar conversación" aria-label="Eliminar ${escape(t.title)}">${icon('trash-2')}</button></div>`).join('');
  for (const btn of $('#threads').querySelectorAll('[data-thread]')) btn.onclick = () => setActive(threads.find(t => t.id === btn.dataset.thread));
  for (const btn of $('#threads').querySelectorAll('[data-delete]')) btn.onclick = () => {
    const id = btn.dataset.delete;
    $('#confirm-dialog').showModal();
    $('#confirm-delete').onclick = safe(async () => {
      if (generating?.threadId === id) generating.controller.abort();
      await remove('threads', id); threads = threads.filter(t => t.id !== id); drafts.delete(id);
      if (!threads.length) { const t = newThread(); threads.push(t); await saveThread(t); }
      if (active.id === id) setActive(threads[0]); else renderThreads();
      $('#confirm-dialog').close();
    });
  }
  refreshIcons();
}
function attachmentHTML(a) { return `<div class="attachment">${a.preview ? `<img src="${escape(a.preview)}" alt="${escape(a.name)}">` : icon('file-text')}<span>${escape(a.name)}<small>${escape(a.note || formatBytes(a.size))}</small></span></div>`; }
const answerHTML = text => DOMPurify.sanitize(marked.parse(text || '', { breaks: true }), { FORBID_TAGS: ['img', 'iframe', 'style', 'input', 'form'], FORBID_ATTR: ['style'] });
function secureLinks(root) {
  for (const a of root.querySelectorAll('a')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
}
function renderStreamingMessage(message) {
  const body = $('#conversation').querySelector(`[data-message="${CSS.escape(message.id)}"] .message-body`);
  if (!body) return;
  const scroller = $('#messages'), atBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 100;
  body.innerHTML = answerHTML(message.content);
  secureLinks(body);
  if (atBottom) scroller.scrollTop = scroller.scrollHeight;
}
function renderMessages() {
  const scroller = $('#messages'), atBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 100;
  $('#empty').hidden = active.messages.length > 0;
  $('#conversation').innerHTML = active.messages.map((m, i) => {
    const pending = generating?.messageId === m.id;
    const content = m.role === 'user' ? escape(m.content) : answerHTML(m.content);
    const meta = m.mode === 'model' ? `${MODELS.find(x => x.id === m.model)?.name || 'IA local'}${m.milliseconds ? ` · ${(m.milliseconds / 1000).toFixed(1)} s` : ''}` : m.mode === 'calculation' ? 'Cálculo local' : m.mode === 'legacy' ? 'Historial anterior' : m.mode === 'reference' ? 'Biblioteca local' : '';
    return `<article class="message ${m.role}" data-message="${m.id}">${m.role === 'assistant' ? '<div class="assistant-label"><img src="icon-192.png" alt="">Guardián</div>' : ''}<div class="message-body ${m.error ? 'error-message' : ''}">${content || (pending ? '<span class="thinking" aria-label="Preparando respuesta"></span>' : '')}</div>${m.attachments?.length ? `<div class="message-attachments">${m.attachments.map(attachmentHTML).join('')}</div>` : ''}${m.role === 'assistant' && !pending ? `<div class="message-actions"><button data-copy="${i}" title="Copiar respuesta" aria-label="Copiar respuesta">${icon('copy')}</button>${i === active.messages.length - 1 ? `<button data-retry="${i}" title="Volver a responder" aria-label="Volver a responder">${icon('rotate-ccw')}</button>` : ''}<span class="message-meta">${escape(meta)}${m.stopped ? ' · Detenida' : ''}${m.truncated ? ' · Límite de respuesta alcanzado' : ''}</span></div>` : ''}${m.sources?.length ? `<details class="source-details"><summary>Referencias consultadas</summary><p>${m.sources.map(escape).join(' · ')}</p></details>` : ''}</article>`;
  }).join('');
  for (const btn of $('#conversation').querySelectorAll('[data-copy]')) btn.onclick = safe(async () => { await navigator.clipboard.writeText(active.messages[Number(btn.dataset.copy)].content); toast('Respuesta copiada'); });
  for (const btn of $('#conversation').querySelectorAll('[data-retry]')) btn.onclick = safe(async () => {
    if (generating || fileJobs || engine.loading) return;
    active.messages.splice(Number(btn.dataset.retry), 1);
    await respond(active);
  });
  secureLinks($('#conversation'));
  refreshIcons();
  if (atBottom || active.messages.length < 3) scroller.scrollTop = scroller.scrollHeight;
}
function renderAttachments() {
  $('#pending-files').innerHTML = draft().attachments.map(a => `<div class="attachment">${icon(a.preview ? 'image' : 'file-text')}<span>${escape(a.name)}</span><button type="button" class="icon-button" data-remove="${a.id}" title="Quitar archivo" aria-label="Quitar ${escape(a.name)}">${icon('x')}</button></div>`).join('');
  for (const btn of $('#pending-files').querySelectorAll('[data-remove]')) btn.onclick = () => { draft().attachments = draft().attachments.filter(a => a.id !== btn.dataset.remove); renderAttachments(); };
  refreshIcons();
}
function render() { renderThreads(); renderMessages(); renderAttachments(); updateState(); resizeInput(); }
function resizeInput() { const input = $('#input'); input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight, 180)}px`; }
function updateState(detail = {}) {
  const busy = !!engine.loading || ['loading', 'downloading', 'verifying'].includes(engine.status);
  const name = MODELS.find(m => m.id === engine.modelId)?.name || null;
  const modelLabel = modelStatusLabel({ modelName: name, busy, installed: installedModels.length > 0 });
  $('#model-status').innerHTML = `${escape(modelLabel)}${icon('chevron-down')}`;
  $('#model-status').setAttribute('aria-label', modelLabel);
  $('#install-banner').hidden = !!engine.modelId || installedModels.length > 0 || busy;
  $('#send').innerHTML = icon(generating ? 'square' : 'arrow-up');
  $('#send').setAttribute('aria-label', generating ? 'Detener respuesta' : 'Enviar mensaje');
  $('#send').title = generating ? 'Detener respuesta' : 'Enviar mensaje';
  $('#send').disabled = !generating && (!!fileJobs || busy);
  $('#compose-status').textContent = generating ? generating.progress || 'Respondiendo en el dispositivo…' : busy ? 'Preparando modelo…' : fileJobs ? 'Leyendo adjuntos…' : '';
  $('#network-dot').classList.toggle('offline', !navigator.onLine);
  $('#network-dot').title = navigator.onLine ? 'Con conexión' : 'Sin conexión';
  if (detail.message) toast(detail.message);
  refreshIcons();
}
async function submit(content = $('#input').value.trim(), isVoice = false) {
  if (generating) { generating.controller.abort(); return; }
  if (fileJobs || engine.loading || (!content && !draft().attachments.length)) return;
  const thread = active, attachments = draft().attachments;
  const text = content || '¿Qué contiene este archivo?';
  const message = { id: crypto.randomUUID(), role: 'user', content: text, attachments, at: Date.now() };
  thread.messages.push(message);
  if (thread.messages.filter(m => m.role === 'user').length === 1) thread.title = text.slice(0, 65);
  draft().text = ''; draft().attachments = []; $('#input').value = '';
  render();
  // respond reserves the generation immediately and saves both messages together.
  await respond(thread, isVoice);
}
async function respond(thread, isVoice = false) {
  if (generating) return;
  const inputThread = { ...thread, messages: [...thread.messages] };
  const answer = { id: crypto.randomUUID(), role: 'assistant', content: '', pending: true, at: Date.now() };
  thread.messages.push(answer);
  const controller = new AbortController();
  let settle;
  const done = new Promise(resolve => { settle = resolve; });
  generating = { threadId: thread.id, messageId: answer.id, controller, done };
  updateState(); renderMessages();
  const checkpoint = responseCheckpoint(snapshot => !controller.signal.aborted && threads.some(t => t.id === snapshot.id) ? saveThread(snapshot) : undefined);
  const saveBeforeSuspension = () => {
    if (!controller.signal.aborted && answer.content) checkpoint.capture(thread, { force: true });
  };
  const onVisibility = () => { if (document.visibilityState === 'hidden') saveBeforeSuspension(); };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', saveBeforeSuspension);
  let lastPaint = 0, lastPromptPercent = 0;
  const generationStartedAt = performance.now();
  try {
    await saveThread(thread);
    const result = await engine.answer(inputThread, index, { signal: controller.signal, voice: isVoice, note: settings.note || '', onProgress: progress => {
      if (controller.signal.aborted) return;
      lastPromptPercent = Math.max(lastPromptPercent, Math.min(100, Math.floor(progress.processed / progress.total * 100)));
      const elapsedSeconds = Math.floor((performance.now() - generationStartedAt) / 1000);
      const elapsed = elapsedSeconds >= 10 ? ` · ${elapsedSeconds} s` : '';
      generating.progress = `Leyendo contexto · ${lastPromptPercent} %${elapsed}`;
      $('#compose-status').textContent = generating.progress;
      if (isVoice && $('#call-dialog').open) voice.onState('thinking', generating.progress);
    }, onToken: text => {
      if (controller.signal.aborted) return;
      generating.progress = '';
      $('#compose-status').textContent = 'Respondiendo en el dispositivo…';
      answer.content = text;
      if (isVoice && $('#call-dialog').open) { $('#call-text').textContent = text; voice.onState('thinking', 'Preparando respuesta…'); }
      checkpoint.capture(thread);
      if (active.id === thread.id && performance.now() - lastPaint > 90) { renderStreamingMessage(answer); lastPaint = performance.now(); }
    } });
    controller.signal.throwIfAborted();
    Object.assign(answer, result);
    if (isVoice && $('#call-dialog').open) { $('#call-text').textContent = result.content; voice.speak(result.content); }
  } catch (e) {
    if (controller.signal.aborted) { answer.stopped = true; if (!answer.content) answer.content = 'Respuesta detenida.'; }
    else { answer.error = true; answer.content ||= `No pude completar la respuesta. ${e.message || 'Prueba de nuevo.'}`; console.error(e); }
    if (isVoice && $('#call-dialog').open && !controller.signal.aborted) { $('#call-text').textContent = answer.content; voice.onState('error', 'No pude completar la respuesta. Puedes volver a hablar.'); }
  } finally {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', saveBeforeSuspension);
    await checkpoint.flush();
    delete answer.pending;
    if (threads.some(t => t.id === thread.id)) await saveThread(thread).catch(() => {});
    generating = null;
    settle();
    renderThreads(); if (active.id === thread.id) renderMessages(); updateState();
  }
}
$('#composer').onsubmit = safe(async e => { e.preventDefault(); await submit(); });
$('#input').oninput = () => { draft().text = $('#input').value; resizeInput(); };
$('#input').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); safe(submit)(); } };
$('#new-chat').onclick = safe(async () => { const t = newThread(); threads.unshift(t); const saving = saveThread(t); setActive(t); $('#input').focus(); await saving; });
$('#search-chats').oninput = renderThreads;
$('#menu').onclick = () => drawer(!document.body.classList.contains('drawer-open'));
$('#scrim').onclick = () => drawer(false);
$('#attach').onclick = () => $('#file-input').click();
$('#file-input').onchange = safe(async () => {
  const files = [...$('#file-input').files]; $('#file-input').value = '';
  const targetDraft = draft(), threadId = active.id;
  if (targetDraft.attachments.length + files.length > 4) throw Error('Adjunta hasta 4 archivos por mensaje.');
  fileJobs++; updateState();
  try { for (const file of files) { const a = await readAttachment(file, text => { $('#compose-status').textContent = text; }); targetDraft.attachments.push(a); if (active.id === threadId) renderAttachments(); } }
  finally { fileJobs--; updateState(); }
});

async function refreshDownloads() {
  const revision = ++downloadsRefreshRevision;
  const nextInstalledModels = await engine.installed();
  const partial = new Map();
  for (const model of MODELS) if (!nextInstalledModels.includes(model.id)) partial.set(model.id, await engine.downloadedBytes(model.id));
  let catalog = [];
  try { catalog = await fetch('./knowledge/catalog.json').then(r => r.json()); } catch {}
  // A slow earlier refresh (for example, the one started when a download
  // resumes) must not overwrite a newer post-pause progress snapshot.
  if (revision !== downloadsRefreshRevision) return;
  installedModels = nextInstalledModels;
  $('#download-count').textContent = installedModels.length + Number(voiceInstalled);
  const locked = !!downloading || !!engine.loading || !!generating || voiceInstalling;
  $('#model-list').innerHTML = [...MODELS].reverse().map(m => {
    const installed = installedModels.includes(m.id), current = engine.modelId === m.id && engine.runtime?.isModelLoaded(), saved = partial.get(m.id) || 0;
    const activating = installed && !current && !!engine.loading;
    return `<article class="model-card ${current ? 'active' : ''}"><span class="module-icon">${icon('cpu')}</span><div><strong>${escape(m.name)}</strong><p class="subtitle">${escape(m.subtitle)} · ${formatBytes(m.bytes)}</p><p>${escape(m.description)}</p>${saved ? `<p>${formatBytes(saved)} guardados de ${formatBytes(m.bytes)}</p>` : ''}</div><div class="model-actions"><button data-model="${m.id}" ${locked || current ? 'disabled' : ''} class="${installed ? '' : 'primary'}">${current ? 'Activo' : activating ? 'Activando…' : installed ? 'Activar' : saved ? 'Continuar descarga' : 'Preparar sin conexión'}</button>${installed ? `<button data-remove-model="${m.id}" class="icon-button" ${locked ? 'disabled' : ''} aria-label="Eliminar modelo ${m.name}" title="Eliminar modelo">${icon('trash-2')}</button>` : ''}</div></article>`;
  }).join('');
  $('#module-list').innerHTML = MODULES.map(m => {
    const data = catalog.find(x => x.id === m.id);
    return `<div class="module-row"><span class="module-icon">${icon(m.icon)}</span><div><strong>${m.name}</strong><p>${data ? `${data.entries} referencias` : ''} · Incluido en la aplicación</p></div><span title="Incluido">${icon('check')}</span></div>`;
  }).join('');
  for (const btn of $('#model-list').querySelectorAll('[data-model]')) btn.onclick = safe(async () => {
    const id = btn.dataset.model;
    if (downloading || engine.loading || generating || voiceInstalling) return;
    const controller = new AbortController();
    downloading = controller;
    downloadRate.reset();
    btn.disabled = true;
    $('#storage-issue').hidden = true;
    refreshDownloads().catch(() => {});
    try { await engine.install(id, controller.signal); toast('Modelo verificado y activo en este dispositivo.'); }
    catch (error) { $('#storage-issue').textContent = error.name === 'AbortError' ? 'Descarga pausada. Los bloques guardados se conservan.' : error.message; $('#storage-issue').hidden = false; throw error; }
    finally {
      if (downloading === controller) {
        downloading = null;
        $('#download-progress').hidden = true;
        await refreshDownloads();
        updateState();
      }
    }
  });
  for (const btn of $('#model-list').querySelectorAll('[data-remove-model]')) btn.onclick = safe(async () => { await engine.deleteModel(btn.dataset.removeModel); await refreshDownloads(); updateState(); });
  const storage = await storageHealth();
  const retired = await engine.retiredBytes();
  $('#clear-retired').hidden = retired === 0;
  $('#clear-retired').disabled = locked;
  $('#retired-size').textContent = formatBytes(retired);
  $('#storage-meter').textContent = storageUsageDescription(storage, formatBytes);
  $('#install-voice').disabled = locked || voiceInstalled;
  $('#install-voice').innerHTML = icon(voiceInstalled ? 'check' : 'download');
  $('#voice-download-status').textContent = voiceInstalled ? 'Instalada · transcripción local' : 'Whisper Tiny · aproximadamente 42 MB';
  refreshIcons();
}
async function openDownloads() {
  drawer(false);
  await refreshDownloads();
  $('#response-performance').textContent = responseTimingText(threads);
  $('#downloads-dialog').showModal();
}
for (const selector of ['#downloads', '#model-status', '#setup']) $(selector).onclick = safe(openDownloads);
$('#storage-diagnostic').onclick = safe(async () => {
  const connectivity = { online: navigator.onLine, serviceWorkerSupported: 'serviceWorker' in navigator,
    controlled: !!navigator.serviceWorker?.controller, activeState: null, shellVersion: null, shellCached: false,
    shellCachedAssets: 0, shellExpectedAssets: 0 };
  let registration;
  try {
    registration = await navigator.serviceWorker?.getRegistration();
    connectivity.activeState = registration?.active?.state || null;
  } catch {}
  try {
    const worker = navigator.serviceWorker?.controller || registration?.active;
    if (worker && 'MessageChannel' in window && 'caches' in window) {
      const status = await new Promise(resolve => {
        const channel = new MessageChannel();
        const timer = setTimeout(() => { channel.port1.close(); channel.port2.close(); resolve(null); }, 1200);
        channel.port1.onmessage = ({ data }) => { clearTimeout(timer); channel.port1.close(); resolve(data); };
        try { worker.postMessage({ type: 'GET_SHELL_STATUS' }, [channel.port2]); }
        catch { clearTimeout(timer); channel.port1.close(); channel.port2.close(); resolve(null); }
      });
      if (typeof status?.version === 'string' && Array.isArray(status.core)) {
        connectivity.shellVersion = status.version;
        connectivity.shellExpectedAssets = status.core.length;
        const shell = await caches.open(`guardian-shell-v2-${status.version}`);
        const cached = await Promise.all(status.core.map(path => shell.match(new URL(path, document.baseURI).href)));
        connectivity.shellCachedAssets = cached.filter(Boolean).length;
        connectivity.shellCached = status.core.length > 0 && connectivity.shellCachedAssets === status.core.length;
      }
    }
  } catch {}
  const report = { at: new Date().toISOString(), connectivity, storage: await storageHealth(), modelBytes: MODELS[0].bytes, savedModelBytes: await engine.downloadedBytes(MODELS[0].id), origin: location.origin, retiredBytes: await engine.retiredBytes(), installed: await engine.installed(), engine: engine.status, standalone: matchMedia('(display-mode: standalone)').matches, secure: isSecureContext, isolated: crossOriginIsolated, userAgent: navigator.userAgent, lastError: $('#storage-issue').hidden ? null : $('#storage-issue').textContent,
    activationFailure: engine.activationDiagnostic || null,
    performance: { selectedBackend: engine.backend || null, gpuProbe: engine.gpuSupport?.reason || null, logicalCPUs: navigator.hardwareConcurrency || null, jspi: typeof WebAssembly.Suspending === 'function', recentResponses: responseMetrics(threads) },
  };
  downloadBlob('guardian-diagnostico.json', new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
});
$('#clear-retired').onclick = safe(async () => { await engine.clearRetired(); await refreshDownloads(); toast('Descargas de modelos anteriores eliminadas. Conversaciones y modelo actual conservados.'); });
$('#cancel-download').onclick = () => downloading?.abort();
const pauseDownload = () => {
  if (shouldPauseWhenHidden(engine.status)) downloading?.abort(new DOMException('Descarga pausada al salir de Safari.', 'AbortError'));
};
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseDownload(); });
window.addEventListener('pagehide', () => {
  pauseDownload();
  engine.releaseForNavigation().catch(() => {});
});
engine.addEventListener('state', ({ detail }) => {
  updateState(detail);
  if (['downloading', 'verifying', 'loading'].includes(detail.status)) {
    $('#download-progress').hidden = false;
    const progress = $('#download-progress progress');
    if (detail.status === 'downloading') {
      progress.value = Math.min(100, (detail.received ?? detail.loaded ?? 0) / detail.total * 100);
      const estimate = Number.isFinite(detail.received) ? downloadRate.update(detail.received, detail.total) : null;
      const rateLabel = estimate ? ` · ${formatBytes(estimate.bytesPerSecond)}/s · aprox. ${formatDownloadRemaining(estimate.remainingSeconds)}` : '';
      $('#download-progress p').textContent = detail.skipTotal > detail.skipped
        ? `Recuperando tramo · ${formatBytes(detail.skipped)} de ${formatBytes(detail.skipTotal)} leídos · ${formatBytes(detail.loaded)} guardados${rateLabel}`
        : `Descargando · ${formatBytes(detail.received ?? detail.loaded ?? 0)} de ${formatBytes(detail.total)} · ${formatBytes(detail.loaded || 0)} guardados${rateLabel}`;
    }
    else if (detail.status === 'loading' && detail.phase === 'storage' && detail.total) {
      downloadRate.reset();
      progress.value = detail.loaded / detail.total * 100;
      $('#download-progress p').textContent = `Preparando archivo local · ${Math.floor(progress.value)} %`;
    } else {
      progress.removeAttribute('value');
      $('#download-progress p').textContent = detail.status === 'verifying' ? `Verificando integridad del modelo${detail.total ? ` · ${Math.floor(detail.loaded / detail.total * 100)} %` : '…'}`
        : activationProgressText(detail);
    }
    $('#cancel-download').hidden = !downloading;
    $('#cancel-download').textContent = detail.status === 'downloading' ? 'Pausar descarga' : 'Cancelar activación';
  }
});
for (const button of document.querySelectorAll('.close-dialog')) button.onclick = () => button.closest('dialog').close();
$('#confirm-cancel').onclick = () => $('#confirm-dialog').close();
$('#settings').onclick = () => { $('#preference-note').value = settings.note || ''; $('#settings-dialog').showModal(); };
$('#save-preferences').onclick = safe(async () => { settings.note = $('#preference-note').value; await write('settings', { id: 'note', value: settings.note }); $('#saved-status').textContent = 'Preferencias guardadas.'; });
function downloadBlob(filename, blob) { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000); }
$('#export-chat').onclick = () => downloadBlob(`${active.title.replace(/[^a-z0-9áéíóúñ -]/gi, '') || 'Conversacion'}.md`, new Blob([active.messages.map(m => `## ${m.role === 'user' ? 'Tú' : 'Guardián'}\n\n${m.content}\n`).join('\n')], { type: 'text/markdown;charset=utf-8' }));
$('#export-all').onclick = () => downloadBlob('guardian-conversaciones.json', new Blob([JSON.stringify({ version: 2, exportedAt: new Date().toISOString(), threads }, null, 2)], { type: 'application/json' }));

const voice = new VoiceSession({
  onState: (state, text) => { $('#call-state').textContent = text; $('#call-mic span').textContent = state === 'listening' ? 'Terminar frase' : ['speaking', 'thinking'].includes(state) ? 'Interrumpir' : 'Hablar'; $('#call-mic').disabled = ['preparing', 'transcribing'].includes(state); if (state === 'error') toast(text); if (voiceInstalling) $('#voice-download-status').textContent = text; },
  onLevel: level => { for (const [i, bar] of [...$('#waveform').children].entries()) bar.style.height = `${6 + level * 44 * (0.4 + 0.6 * Math.abs(Math.sin(i * 1.7)))}px`; },
  onText: async text => { $('#call-text').textContent = text; voice.onState('thinking', 'Preparando respuesta…'); await submit(text, true); },
});
$('#waveform').innerHTML = '<span></span>'.repeat(25);
async function installVoice() {
  if (voiceInstalling || generating || downloading) return;
  voiceInstalling = true; $('#install-voice').disabled = true;
  try {
    await voice.install();
    const cache = await caches.open('transformers-cache');
    settings['voice-files'] = (await cache.keys()).map(r => r.url).filter(u => u.includes('/Xenova/whisper-tiny/') && u.includes(VOICE_REVISION));
    await write('settings', { id: 'voice-files', value: settings['voice-files'] });
    voiceInstalled = await hasVoiceCache();
    if (!voiceInstalled) throw Error('La voz no quedó guardada completa. Vuelve a descargarla.');
    toast('Voz local instalada.');
  }
  finally { voiceInstalling = false; await voice.close(); await refreshDownloads(); }
}
$('#install-voice').onclick = safe(installVoice);
$('#call').onclick = safe(async () => {
  if (!engine.modelId || !voiceInstalled) { await openDownloads(); toast(!engine.modelId ? 'Activa un modelo para conversar por voz.' : 'Descarga la voz para hablar sin conexión.'); return; }
  if (generating) { toast('Espera a que termine la respuesta.'); return; }
  $('#call-state').textContent = 'Listo para escucharte'; $('#call-text').textContent = ''; $('#call-dialog').showModal();
});
$('#call-mic').onclick = safe(async () => {
  if (voice.recording) { voice.stopRecording(); return; }
  const epoch = voice.epoch;
  if (generating) {
    const previous = generating;
    voice.onState('preparing', 'Interrumpiendo respuesta…');
    previous.controller.abort();
    await previous.done;
  }
  if (voice.epoch === epoch && $('#call-dialog').open) await voice.start();
});
async function endCall() { if (generating) generating.controller.abort(); await voice.close(); $('#call-dialog').close(); }
$('#close-call').onclick = safe(endCall); $('#hangup').onclick = safe(endCall);
$('#call-dialog').addEventListener('cancel', safe(async e => { e.preventDefault(); await endCall(); }));
document.addEventListener('visibilitychange', () => { if (document.hidden && $('#call-dialog').open) safe(endCall)(); });
for (const name of ['online', 'offline']) addEventListener(name, () => { updateState(); updateOfflineLabel(); });
let shellReady = false, swRegistration;
function updateOfflineLabel() { $('#offline-status').textContent = shellReady ? navigator.onLine ? 'Aplicación guardada' : 'Sin conexión' : 'Preparando aplicación…'; }
async function registerOffline() {
  if (!('serviceWorker' in navigator) || !isSecureContext) { $('#offline-status').textContent = 'Instalación offline requiere HTTPS'; return; }
  swRegistration = await navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' });
  const check = () => { $('#update-banner').hidden = !(swRegistration.waiting && navigator.serviceWorker.controller); };
  swRegistration.addEventListener('updatefound', () => swRegistration.installing?.addEventListener('statechange', check));
  check();
  await navigator.serviceWorker.ready;
  shellReady = true; updateOfflineLabel();
}
$('#update-app').onclick = () => {
  if (generating || downloading || fileJobs || voiceInstalling) { toast('Espera a que termine la operación antes de actualizar.'); return; }
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  swRegistration?.waiting?.postMessage({ type: 'ACTIVATE_UPDATE' });
};
async function init() {
  refreshIcons();
  await db(); await migrateLegacy();
  installMessenger({ toast });
  settings = Object.fromEntries((await readAll('settings')).map(s => [s.id, s.value]));
  engine.activationDiagnostic = settings['activation-diagnostic'] || null;
  voiceInstalled = await hasVoiceCache();
  threads = await readAll('threads');
  for (const t of threads) t.messages = recoverResponses(t.messages);
  if (!threads.length) { threads.push(newThread()); await saveThread(threads[0]); }
  active = threads.find(t => t.id === settings['active-thread']) || threads[0];
  for (const control of document.querySelectorAll('button, textarea, input')) control.disabled = false;
  document.body.dataset.ready = 'true';
  render();
  registerOffline().catch(e => { console.error(e); $('#offline-status').textContent = 'Aplicación aún no guardada'; toast('No se completó la instalación offline. Mantén la conexión y vuelve a abrir la aplicación.'); });
  index = await loadKnowledge();
  installedModels = await engine.installed();
  if (installedModels.length) {
    const selected = installedModels.includes(settings['active-model']) ? settings['active-model'] : installedModels[0];
    const recovery = recoverInterruptedActivation(engine.activationDiagnostic, settings['activation-failed'], selected);
    engine.activationDiagnostic = recovery.diagnostic;
    if (recovery.interrupted) {
      settings['activation-failed'] = recovery.failure;
      await engine.writeActivationDiagnostic(recovery.diagnostic, { force: true });
      await write('settings', { id: 'activation-failed', value: recovery.failure });
    }
    const failedActivation = recovery.failure;
    const hasCurrentFailure = failedActivation && typeof failedActivation === 'object' && failedActivation.modelId === selected;
    if (hasCurrentFailure) {
      engine.activationError = failedActivation.reason === 'interrupted'
        ? 'La activación anterior se interrumpió. El modelo sigue guardado; mantén Safari abierto y pulsa Activar desde Descargas para reintentarlo.'
        : 'El modelo no está activo. Abre Descargas y pulsa Activar; el contenido guardado se conserva.';
      toast(engine.activationError);
    } else {
      // Retry one legacy failure from releases that stored only the model id.
      downloading = new AbortController();
      try { await engine.activate(selected, { signal: downloading.signal }); }
      catch (e) { toast('El modelo sigue descargado, pero no pudo activarse. Abre Descargas para reintentarlo.'); }
      finally { downloading = null; }
    }
    $('#download-progress').hidden = true; updateState();
  }
  await refreshDownloads();
}
init().catch(e => { console.error(e); toast(`No se pudo iniciar Guardián: ${e.message}`); $('#offline-status').textContent = 'Error de almacenamiento'; });
