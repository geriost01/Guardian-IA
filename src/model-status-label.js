export function modelStatusLabel({ modelName = null, busy = false, installed = false } = {}) {
  if (modelName) return `${modelName} · en dispositivo`;
  if (busy) return 'Preparando modelo…';
  if (installed) return 'Modelo guardado · activar';
  return 'Biblioteca local';
}
