export const notificationsSupported = () => 'Notification' in window;

export async function requestNotifications() {
  if (!notificationsSupported()) return false;
  return (await Notification.requestPermission()) === 'granted';
}

const allowed = () => notificationsSupported() && Notification.permission === 'granted';
const statusTag = (route) => `clockjs-status-${route}`;

/** Silent ongoing notification that opens `route` when tapped. */
export async function showStatus(route, { title, body }) {
  if (!allowed()) return;
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    await registration?.showNotification(title, {
      body, icon: 'icons/icon-192.png', tag: statusTag(route), silent: true, data: { route },
    });
  } catch (error) {
    console.warn('Notifica non disponibile', error);
  }
}

export async function closeStatus(route) {
  if (!allowed()) return;
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    const shown = await registration?.getNotifications({ tag: statusTag(route) });
    shown?.forEach((notification) => notification.close());
  } catch (error) {
    console.warn('Notifica non disponibile', error);
  }
}

export async function notify(title, body) {
  if (!allowed()) return;
  const options = { body, icon: 'icons/icon-192.png', tag: 'clockjs-timer' };
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    // Android only supports notifications shown through the service worker.
    if (registration) await registration.showNotification(title, options);
    else new Notification(title, options);
  } catch (error) {
    console.warn('Notifica non disponibile', error);
  }
}
