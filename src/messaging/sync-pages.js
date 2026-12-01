const MAX_SYNC_PAGES = 5;

export async function collectSyncPages(sync, initialCursor, pageLimit = 3) {
  if (typeof sync !== "function") throw new TypeError("Falta el transporte de sincronización.");
  if (!Number.isSafeInteger(initialCursor) || initialCursor < 0) throw new TypeError("El cursor local de sincronización no es válido.");
  if (!Number.isSafeInteger(pageLimit) || pageLimit < 1) throw new TypeError("El límite de páginas no es válido.");

  const limit = Math.min(pageLimit, MAX_SYNC_PAGES);
  const events = [];
  let cursor = initialCursor;
  let hasMore = false;
  let pages = 0;

  do {
    const page = await sync(cursor);
    if (!page || !Array.isArray(page.events) || typeof page.hasMore !== "boolean") {
      throw new TypeError("El servidor devolvió una página de sincronización incompleta.");
    }
    let lastEventId = cursor;
    for (const event of page.events) {
      if (!Number.isSafeInteger(event?.id) || event.id <= lastEventId) {
        throw new TypeError("El servidor devolvió eventos fuera de orden.");
      }
      lastEventId = event.id;
    }
    const nextCursor = page.cursor;
    if (!Number.isSafeInteger(nextCursor) || nextCursor < cursor || nextCursor !== lastEventId) {
      throw new TypeError("El cursor del servidor no coincide con los eventos recibidos.");
    }
    if (page.hasMore && page.events.length === 0) {
      throw new TypeError("El servidor indicó que hay más eventos sin avanzar el cursor.");
    }

    events.push(...page.events);
    cursor = nextCursor;
    hasMore = page.hasMore;
    pages++;
  } while (hasMore && pages < limit);

  return { events, cursor, hasMore, pages };
}
