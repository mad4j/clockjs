export const wakeLockSupported = () => 'wakeLock' in navigator;

export function bindWakeLock(settings) {
  if (!wakeLockSupported()) return;
  let lock = null;
  let pending = false;
  const wanted = () => settings.get().keepAwake && document.visibilityState === 'visible';

  async function sync() {
    if (pending) return;
    pending = true;
    try {
      if (wanted() && !lock) {
        lock = await navigator.wakeLock.request('screen');
        lock.addEventListener('release', () => { lock = null; });
      }
      // The setting may have changed while the request was in flight.
      if (!wanted() && lock) await lock.release();
    } catch {
      lock = null; // denied, e.g. low battery
    }
    pending = false;
  }

  settings.subscribe(sync);
  document.addEventListener('visibilitychange', sync);
  sync();
}
