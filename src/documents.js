import { unzipSync, strFromU8 } from 'fflate';

const MAX_FILE = 20 * 1024 * 1024;
const MAX_TEXT = 150000;
export async function readAttachment(file, progress = () => {}) {
  if (file.size > MAX_FILE) throw Error(`${file.name}: el límite es 20 MB por archivo.`);
  const result = { id: crypto.randomUUID(), name: file.name, type: file.type, size: file.size, text: '', note: '' };
  const ext = file.name.split('.').at(-1).toLowerCase();
  if (file.type.startsWith('image/')) {
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) throw Error('No se pudo abrir la imagen. Prueba JPG o PNG.');
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas'); canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
    result.preview = canvas.toDataURL('image/jpeg', 0.72);
    const ocr = await import('tesseract.js');
    const createWorker = ocr.createWorker || ocr.default.createWorker;
    progress('Leyendo texto de la imagen…');
    const worker = await createWorker('spa', 1, { workerPath: new URL('runtime/ocr/worker.min.js', document.baseURI).href, corePath: new URL('runtime/ocr/tesseract-core-simd-lstm.wasm.js', document.baseURI).href, langPath: new URL('runtime/ocr/', document.baseURI).href, gzip: true, logger: m => { if (m.status === 'recognizing text') progress(`Leyendo imagen · ${Math.round(m.progress * 100)} %`); } });
    try { result.text = (await worker.recognize(result.preview)).data.text.trim(); }
    finally { await worker.terminate(); }
    result.note = result.text ? 'Texto extraído de la imagen; no es análisis visual.' : 'Imagen adjunta sin texto legible. El modelo actual no interpreta su contenido visual.';
  } else if (ext === 'pdf') {
    progress('Leyendo PDF…');
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('runtime/pdf.worker.min.mjs', document.baseURI).href;
    const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, useSystemFonts: true });
    const pdf = await task.promise;
    try {
      for (let p = 1; p <= Math.min(pdf.numPages, 100) && result.text.length < MAX_TEXT; p++) {
        const page = await pdf.getPage(p), content = await page.getTextContent();
        result.text += `\n[Página ${p}]\n${content.items.map(i => i.str || '').join(' ')}\n`;
      }
      if (!result.text.replace(/\[Página \d+\]/g, '').trim()) result.note = 'Este PDF no contiene texto extraíble. Adjunta las páginas como imágenes para leer su texto.';
      if (pdf.numPages > 100) result.note = 'Se leyeron las primeras 100 páginas.';
    } finally { await task.destroy(); }
  } else if (ext === 'docx') {
    // Filter before inflation so an unrelated archive member cannot exhaust memory.
    const entries = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: f => f.name === 'word/document.xml' && f.originalSize <= 5 * 1024 * 1024 });
    if (!entries['word/document.xml']) throw Error('El DOCX no contiene texto legible o supera el límite de lectura.');
    const xml = new DOMParser().parseFromString(strFromU8(entries['word/document.xml']), 'application/xml');
    result.text = [...xml.getElementsByTagName('w:p')].map(p => [...p.getElementsByTagName('w:t')].map(t => t.textContent).join('')).join('\n');
  } else if (['txt', 'md', 'csv', 'json', 'log', 'xml', 'html', 'js', 'ts', 'py', 'css'].includes(ext) || file.type.startsWith('text/')) {
    result.text = await file.text();
    if (['html', 'xml'].includes(ext)) result.text = new DOMParser().parseFromString(result.text, 'text/html').body.textContent;
  } else throw Error(`No puedo leer .${ext}. Usa TXT, PDF, DOCX, CSV o una imagen.`);
  if (result.text.length > MAX_TEXT) { result.text = result.text.slice(0, MAX_TEXT); result.note = 'Se leyó el inicio del archivo (150.000 caracteres).'; }
  return result;
}
