export function activationProgressText(detail = {}) {
  const elapsed = Number.isFinite(detail.elapsedSeconds) ? Math.max(0, detail.elapsedSeconds) : 0;
  const attempt = Number.isFinite(detail.attemptElapsedSeconds) ? Math.max(0, detail.attemptElapsedSeconds) : elapsed;
  const deadline = Number.isFinite(detail.deadlineSeconds) ? Math.max(1, detail.deadlineSeconds) : null;

  if (detail.phase === 'storage') {
    if (Number.isFinite(detail.total) && detail.total > 0 && Number.isFinite(detail.loaded)) {
      return `Preparando archivo local · ${Math.floor(Math.min(1, detail.loaded / detail.total) * 100)} % · ${elapsed} s`;
    }
    return `Abriendo el modelo guardado · ${elapsed} s`;
  }
  if (detail.phase === 'preparing') return `Preparando el modelo para el motor · ${elapsed} s`;
  if (detail.phase === 'checking') return `Comprobando el motor disponible · ${elapsed} s`;
  if (detail.phase === 'saving') return `Finalizando la activación · ${elapsed} s`;
  if (detail.phase === 'runtime') {
    const backend = detail.backend === 'gpu' ? 'GPU' : 'CPU';
    return `Activando motor ${backend} · ${attempt}${deadline ? ` / ${deadline}` : ''} s · ${elapsed} s total · Mantén Guardián en pantalla`;
  }
  return `Preparando el modelo local · ${elapsed} s`;
}
