export function storageUsageDescription(storage, formatBytes = value => String(value)) {
  if (storage.available !== null) {
    const persistence = storage.persistent
      ? 'El navegador concedió almacenamiento persistente.'
      : 'El navegador podría liberar los datos guardados.';
    return `Este sitio usa ${formatBytes(storage.usage)} en este dispositivo. El navegador estima ${formatBytes(storage.available)} de cuota disponible para este sitio; no representa el espacio libre total del equipo. ${persistence}`;
  }
  return 'Los datos de este sitio se guardan en este dispositivo. El navegador no informa la cuota disponible; esta cifra no equivale al espacio libre total del equipo.';
}
