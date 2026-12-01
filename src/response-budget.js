const normalize = text => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const DETAIL_REQUEST = /\b(?:paso a paso|detalladamente|con detalle|en profundidad|a fondo|extenso|extensa|con ejemplos|con contexto|step by step|in detail|in depth|thoroughly|comprehensive|with examples|with context)\b/;
const TIGHT_REQUEST = /\b(?:solo la respuesta|solo el resultado|solo el numero|just the answer|only the answer|only the number|no expliques|sin explicacion|sin detalles)\b/;
const BRIEF_REQUEST = /(?:\b(?:short|brief|concise)\s+answer\b|\brespuesta\s+(?:corta|breve|concisa)\b|\b(?:responde|contesta|dime|cuenta|explica|hablemos|hazlo|dilo|resume|respond|answer|reply|keep|make|give|say|write)\b[^.!?\n]{0,60}\b(?:corto|corta|cortico|cortica|cortito|cortita|breve|brevemente|short|brief|concise)\b|\b(?:brevemente|briefly)\b|\b(?:en|in)\s+(?:una|one|a|dos|two|2)\s+(?:frase|frases|oracion|oraciones|sentence|sentences)\b|\b(?:con pocas palabras|in a few words)\b)/;
const MULTIPART_REQUEST = /\b(?:ademas|tambien|por otro lado|and also|as well|compare|compara|diferencias|pros y contras|pros and cons|pasos|step by step|planifica|plan a|analiza|analyze|desglosa|break down)\b/;

function isShortSingleRequest(text) {
  const words = text.match(/[\p{L}\p{N}]+/gu) || [];
  const questionMarks = (text.match(/\?/g) || []).length;
  return text.length <= 180
    && words.length <= 30
    && questionMarks <= 1
    && !/[\n;]/.test(text)
    && !/^\s*(?:[-*•]|\d+[.)])\s/m.test(text)
    && !MULTIPART_REQUEST.test(text);
}

function withoutQuotedText(text) {
  return text
    .replace(/“[^”]*”|‘[^’]*’|"[^"]*"|'[^']*'|`[^`]*`/g, ' ');
}

export function responseTokenLimit(query, { voice = false } = {}) {
  if (voice) return 200;
  const text = normalize(withoutQuotedText(query));
  if (DETAIL_REQUEST.test(text)) return 700;
  if (TIGHT_REQUEST.test(text)) return 80;
  if (BRIEF_REQUEST.test(text)) return 80;
  if (isShortSingleRequest(text)) return 96;
  return 700;
}
