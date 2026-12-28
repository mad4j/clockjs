export const notificationsSupported = () => 'Notification' in window;

export async function requestNotifications() {
  if (!notificationsSupported()) return false;
  return (await Notification.requestPermission()) === 'granted';
}

export async function notify(title, body) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return;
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
