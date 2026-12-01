export class VoiceSession {
  constructor({ onState, onText, onLevel }) { this.onState = onState; this.onText = onText; this.onLevel = onLevel; this.worker = null; this.recording = false; this.pending = null; this.epoch = 0; this.speechEpoch = 0; }
  async workerRequest(message) {
    if (this.pending) throw Error('La voz está ocupada.');
    if (!this.worker) this.worker = new Worker(new URL('assets/speech-worker.js', document.baseURI), { type: 'module' });
    return new Promise((resolve, reject) => {
      const worker = this.worker;
      const request = { reject: error => finish(error) };
      const finish = (error, data) => {
        if (this.pending !== request) return;
        clearTimeout(timer);
        this.pending = null;
        worker.onmessage = worker.onerror = null;
        if (error) { worker.terminate(); if (this.worker === worker) this.worker = null; reject(error); }
        else resolve(data);
      };
      const timer = setTimeout(() => finish(Error('La voz local no respondió a tiempo. Puedes volver a intentarlo.')), message.type === 'install' ? 600000 : 180000);
      this.pending = request;
      worker.onmessage = ({ data }) => {
        if (this.pending !== request) return;
        if (data.type === 'progress') { this.onState('preparing', data.progress.status === 'progress' ? `Descargando voz · ${Math.round(data.progress.progress || 0)} %` : 'Preparando voz local…'); return; }
        if (data.type === 'error') finish(Error(data.message)); else finish(null, data);
      };
      worker.onerror = e => finish(Error(e.message || 'No se pudo iniciar la voz local.'));
      try { worker.postMessage({ ...message, offline: !navigator.onLine }); } catch (error) { finish(error); }
    });
  }
  async install() { await this.workerRequest({ type: 'install' }); this.onState('ready', 'Voz instalada'); }
  async start() {
    if (this.recording || this.pending || this.starting || this.transcribing || this.stopping) return;
    if (!navigator.mediaDevices?.getUserMedia) throw Error('El micrófono necesita Safari con una dirección HTTPS.');
    this.stopSpeaking();
    const epoch = this.epoch;
    const operation = {}; this.starting = operation;
    let stream, context;
    try {
    this.onState('preparing', 'Preparando micrófono…');
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    if (this.epoch !== epoch) { stream.getTracks().forEach(t => t.stop()); return; }
    this.stream = stream;
    context = new AudioContext(); this.context = context;
    await context.resume();
    if (this.epoch !== epoch) { stream.getTracks().forEach(t => t.stop()); await context.close().catch(() => {}); return; }
    const analyser = context.createAnalyser(); analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    this.chunks = [];
    this.recorder = new MediaRecorder(this.stream);
    this.recorder.ondataavailable = e => { if (this.epoch === epoch && e.data.size) this.chunks.push(e.data); };
    this.recorder.onstop = () => { if (this.epoch === epoch) { this.stopping = false; this.transcribe().catch(e => { if (this.epoch === epoch) this.onState('error', e.message); }); } };
    this.recorder.start();
    this.recording = true;
    this.onState('listening', 'Te escucho');
    const buffer = new Float32Array(analyser.fftSize);
    const start = performance.now(); let lastSound = start, heard = false;
    this.heardSpeech = false;
    this.timer = setInterval(() => {
      analyser.getFloatTimeDomainData(buffer);
      const level = Math.sqrt(buffer.reduce((n, x) => n + x * x, 0) / buffer.length);
      this.onLevel(Math.min(1, level * 10));
      if (level > 0.016) { lastSound = performance.now(); heard = true; this.heardSpeech = true; }
      if ((heard && performance.now() - lastSound > 1500) || performance.now() - start > 22000) this.stopRecording();
    }, 80);
    } catch (error) {
      stream?.getTracks().forEach(t => t.stop());
      await context?.close().catch(() => {});
      if (this.epoch === epoch) { this.recording = false; this.onState('error', error.message); throw error; }
    } finally { if (this.starting === operation) this.starting = null; }
  }
  stopRecording() {
    if (!this.recording) return;
    this.recording = false;
    this.stopping = true;
    clearInterval(this.timer); this.onLevel(0);
    this.recorder.stop();
    this.stream?.getTracks().forEach(t => t.stop());
  }
  async transcribe() {
    if (this.transcribing) return;
    const operation = {}; this.transcribing = operation;
    const epoch = this.epoch;
    const context = this.context;
    try {
    if (!this.heardSpeech) { this.chunks = []; if (this.epoch === epoch) this.onState('ready', 'No detecté voz. Puedes intentarlo de nuevo.'); return; }
    this.onState('transcribing', 'Transcribiendo en el dispositivo…');
    const blob = new Blob(this.chunks, { type: this.recorder.mimeType });
    this.chunks = [];
      const buffer = await context.decodeAudioData(await blob.arrayBuffer());
      const offline = new OfflineAudioContext(1, Math.ceil(buffer.duration * 16000), 16000);
      const source = offline.createBufferSource(); source.buffer = buffer; source.connect(offline.destination); source.start();
      const resampled = await offline.startRendering();
      if (this.epoch !== epoch) return;
      const result = await this.workerRequest({ type: 'transcribe', audio: resampled.getChannelData(0) });
      if (this.epoch !== epoch) return;
      if (this.transcribing === operation) this.transcribing = null;
      if (result.text?.trim()) await this.onText(result.text.trim()); else this.onState('ready', 'No detecté palabras. Puedes intentarlo de nuevo.');
    } finally { await context?.close().catch(() => {}); if (this.transcribing === operation) this.transcribing = null; }
  }
  speak(text) {
    this.stopSpeaking();
    const speechEpoch = this.speechEpoch;
    if (!globalThis.speechSynthesis || !globalThis.SpeechSynthesisUtterance) { this.onState('ready', 'Respuesta disponible en el chat; este navegador no ofrece voz local.'); return; }
    const voices = speechSynthesis.getVoices().filter(v => v.localService && v.lang.startsWith('es'));
    if (!voices.length) { this.onState('ready', 'Respuesta en el chat. No hay una voz española local disponible.'); return; }
    const utterance = new SpeechSynthesisUtterance(text.replace(/[#*_`]/g, ''));
    utterance.voice = voices[0]; utterance.lang = voices[0].lang; utterance.rate = 1;
    utterance.onend = () => { if (speechEpoch === this.speechEpoch) this.onState('ready', 'Listo para escucharte'); };
    utterance.onerror = () => { if (speechEpoch === this.speechEpoch) this.onState('ready', 'Respuesta disponible en el chat'); };
    this.onState('speaking', 'Guardián está hablando');
    speechSynthesis.speak(utterance);
  }
  stopSpeaking() { this.speechEpoch++; globalThis.speechSynthesis?.cancel(); }
  async close() {
    this.epoch++;
    this.starting = null; this.transcribing = null; this.stopping = false;
    this.stopSpeaking(); clearInterval(this.timer);
    if (this.recorder?.state === 'recording') { this.recorder.onstop = null; this.recorder.stop(); }
    this.recording = false; this.stream?.getTracks().forEach(t => t.stop());
    this.pending?.reject(new DOMException('Llamada terminada', 'AbortError')); this.pending = null;
    this.worker?.terminate(); this.worker = null;
    await this.context?.close().catch(() => {});
  }
}
