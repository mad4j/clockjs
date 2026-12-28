// Bump VERSION whenever a precached file changes, so installed apps receive the update.
const VERSION = 'v31';
const PREFIX = 'clockjs-';
const CACHE = PREFIX + VERSION;

const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/tokens.css',
  'css/app.css',
  'fonts/DSEG7Classic-Bold.woff2',
  'fonts/DSEG-LICENSE.txt',
  'js/main.js',
  'js/theme.js',
  'js/theme-boot.js',
  'js/core/activity.js',
  'js/core/appInfo.js',
  'js/core/cities.js',
  'js/core/dates.js',
  'js/core/router.js',
  'js/core/settings.js',
  'js/core/stopwatch.js',
  'js/core/storage.js',
  'js/core/swipe.js',
  'js/core/time.js',
  'js/core/timer.js',
  'js/services/alarm.js',
  'js/services/notifications.js',
  'js/services/pwa.js',
  'js/services/stopwatchService.js',
  'js/services/systemStatus.js',
  'js/services/ticker.js',
  'js/services/timerService.js',
  'js/services/wakeLock.js',
  'js/ui/activity.js',
  'js/ui/dom.js',
  'js/ui/icons.js',
  'js/ui/snackbar.js',
  'js/ui/swipe.js',
  'js/views/clock.js',
  'js/views/dates.js',
  'js/views/settings.js',
  'js/views/stopwatch.js',
  'js/views/timer.js',
  'js/views/world.js',
  'icons/favicon.svg',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(
    ASSETS.map((url) => new Request(url, { cache: 'reload' })),
  )));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    // Other apps may share this origin (e.g. GitHub Pages): only delete our own caches.
    await Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      return await fetch(request);
    } catch (error) {
      if (request.mode === 'navigate') return cache.match('index.html');
      throw error;
    }
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const route = event.notification.data?.route;
  event.waitUntil((async () => {
    const [client] = await self.clients.matchAll({ type: 'window' });
    if (client) {
      await client.focus();
      if (route) client.postMessage({ route });
    } else {
      await self.clients.openWindow(`./#${route ?? 'timer'}`);
    }
  })());
});
