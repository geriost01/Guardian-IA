export async function storageHealth(storage = globalThis.navigator?.storage) {
  const estimate = await storage?.estimate?.().catch(() => null);
  const persistent = await storage?.persisted?.().catch(() => false);
  const quota = Number.isFinite(estimate?.quota) ? estimate.quota : null;
  const usage = Number.isFinite(estimate?.usage) ? estimate.usage : null;
  return { quota, usage, available: quota !== null && usage !== null ? Math.max(0, quota - usage) : null, persistent: !!persistent };
}

export function installationError(error, userAgent = globalThis.navigator?.userAgent || '') {
  if (error?.name === 'QuotaExceededError' || /quota/i.test(error?.message || '')) {
    if (/iPhone|iPad|iPod/i.test(userAgent) && /Safari/i.test(userAgent) && !/CriOS|FxiOS|EdgiOS/i.test(userAgent)) {
      return 'Safari no pudo guardar más datos de Guardián en el iPhone. El progreso confirmado se conserva. Comprueba Ajustes > General > Almacenamiento del iPhone, sal de navegación privada y vuelve a pulsar Continuar descarga. No borres los datos del sitio: también contienen tus conversaciones.';
    }
    if (/Chrome|Chromium|Edg\//i.test(userAgent)) {
      return 'Chrome no pudo guardar más datos de Guardián para este sitio. El progreso confirmado se conserva. Vuelve a intentarlo en una ventana normal, no de incógnito; si vuelve a fallar, revisa el espacio libre del dispositivo. No borres los datos del sitio: también contienen tus conversaciones.';
    }
    return 'El navegador no pudo guardar más datos de Guardián en este dispositivo. El progreso confirmado se conserva. Vuelve a intentarlo en una ventana normal y revisa el espacio libre del dispositivo. No borres los datos del sitio: también contienen tus conversaciones.';
  }
  if (/not enough space|disk full|no space|espacio disponible/i.test(error?.message || '')) {
    return 'No hay espacio suficiente para guardar más datos de Guardián en este dispositivo. El progreso confirmado se conserva. Libera espacio y pulsa Continuar descarga. No borres los datos del sitio: también contienen tus conversaciones.';
  }
  return error?.message || 'No se pudo preparar el modelo.';
}
