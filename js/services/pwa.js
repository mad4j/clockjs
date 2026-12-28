import { showSnackbar } from '../ui/snackbar.js';

export function setupPwa(installButton) {
  let installPrompt = null;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    installButton.hidden = true;
    showSnackbar('Applicazione installata');
  });
  installButton.addEventListener('click', async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    installPrompt = null;
    installButton.hidden = true;
  });

  registerServiceWorker();
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  let updateRequested = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updateRequested) location.reload();
  });

  const offerUpdate = (worker) => showSnackbar('Nuova versione disponibile', {
    action: 'Aggiorna',
    duration: 0,
    onAction: () => {
      updateRequested = true;
      worker.postMessage('SKIP_WAITING');
    },
  });

  try {
    const registration = await navigator.serviceWorker.register('sw.js');
    if (registration.waiting && navigator.serviceWorker.controller) offerUpdate(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(worker);
      });
    });
  } catch (error) {
    console.warn('Service worker non registrato', error);
  }
}
