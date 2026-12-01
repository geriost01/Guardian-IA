export async function acquireScreenWakeLock(navigatorRef = globalThis.navigator, documentRef = globalThis.document) {
  let stopped = false;
  let requesting = false;
  let sentinel = null;

  const request = async () => {
    if (stopped || requesting || sentinel || documentRef?.visibilityState === 'hidden') return;
    requesting = true;
    try {
      const lock = navigatorRef?.wakeLock;
      if (!lock?.request) return;
      const acquired = await lock.request('screen');
      if (stopped) {
        await Promise.resolve(acquired.release()).catch(() => {});
        return;
      }
      sentinel = acquired;
      acquired.addEventListener?.('release', () => {
        if (sentinel === acquired) sentinel = null;
      }, { once: true });
    } catch {
      // Screen wake locks are optional; activation must still work without one.
    } finally {
      requesting = false;
    }
  };

  const onVisibilityChange = () => {
    if (documentRef?.visibilityState !== 'hidden') void request();
  };
  documentRef?.addEventListener?.('visibilitychange', onVisibilityChange);
  await request();

  return async () => {
    stopped = true;
    documentRef?.removeEventListener?.('visibilitychange', onVisibilityChange);
    const current = sentinel;
    sentinel = null;
    if (current) await Promise.resolve(current.release()).catch(() => {});
  };
}
