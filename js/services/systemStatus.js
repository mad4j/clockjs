import { stopwatchNotice, timerNotice } from '../core/activity.js';
import { LOCALE } from '../core/time.js';
import { closeStatus, showStatus } from './notifications.js';

// Only Android keeps a silent notification in the status bar; desktops would pop up a toast.
const statusNotifications = /Android/i.test(navigator.userAgent);

/** Mirrors stopwatch and timer on the system bar, as far as the platform allows. */
export function bindSystemStatus({ settings, stopwatchService, timerService }) {
  let queue = Promise.resolve();

  // Badge of the installed app in the taskbar, dock or home screen.
  function syncBadge() {
    const active = stopwatchService.get().running || ['running', 'done'].includes(timerService.get().status);
    (active ? navigator.setAppBadge?.() : navigator.clearAppBadge?.())?.catch(() => {});
  }

  async function syncNotifications() {
    const wanted = document.visibilityState === 'hidden' && settings.get().notifications;
    const now = Date.now();
    const clock = (time) => new Date(time).toLocaleTimeString(LOCALE, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: settings.get().hour12,
    });
    const notices = {
      stopwatch: stopwatchNotice(stopwatchService.get(), now, clock),
      timer: timerNotice(timerService.get(), now, clock),
    };
    for (const [route, notice] of Object.entries(notices)) {
      if (wanted && notice) await showStatus(route, notice);
      else await closeStatus(route);
    }
  }

  function sync() {
    syncBadge();
    // Serialised, so that a quick hide and show cannot leave a stale notification behind.
    if (statusNotifications) queue = queue.then(syncNotifications);
  }

  stopwatchService.subscribe(sync);
  timerService.subscribe(sync);
  settings.subscribe(sync);
  document.addEventListener('visibilitychange', sync);
  sync();
}
