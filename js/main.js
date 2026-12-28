import { anchor, isAnchored, visit } from './core/router.js';
import { createSettings } from './core/settings.js';
import { stopAlarm, unlockAudio } from './services/alarm.js';
import { setupPwa } from './services/pwa.js';
import { createStopwatchService } from './services/stopwatchService.js';
import { bindSystemStatus } from './services/systemStatus.js';
import { createTimerService } from './services/timerService.js';
import { bindWakeLock, wakeLockSupported } from './services/wakeLock.js';
import { bindTheme } from './theme.js';
import { bindActivity } from './ui/activity.js';
import { byRef, element, hydrateIcons } from './ui/dom.js';
import { showSnackbar } from './ui/snackbar.js';
import { bindSwipe } from './ui/swipe.js';
import { createClockView } from './views/clock.js';
import { createDatesView } from './views/dates.js';
import { createSettingsView } from './views/settings.js';
import { createStopwatchView } from './views/stopwatch.js';
import { createTimerView } from './views/timer.js';
import { createWorldView } from './views/world.js';

const ROUTES = [
  { id: 'clock', label: 'Orologio', icon: 'clock' },
  { id: 'world', label: 'Mondo', icon: 'globe' },
  { id: 'stopwatch', label: 'Cronometro', icon: 'stopwatch' },
  { id: 'timer', label: 'Timer', icon: 'timer' },
  { id: 'dates', label: 'Date', icon: 'calendar' },
  { id: 'settings', label: 'Opzioni', icon: 'settings' },
];

const refs = byRef(document.body);
const settings = createSettings();
const alarmDialog = document.getElementById('alarm-dialog');

const timerService = createTimerService(settings, {
  onExpired({ late }) {
    if (late) showSnackbar('Il timer è scaduto mentre l’app era chiusa');
    else if (!alarmDialog.open) alarmDialog.showModal();
  },
});
alarmDialog.addEventListener('close', () => {
  stopAlarm();
  if (timerService.get().status === 'done') timerService.reset();
});

const stopwatchService = createStopwatchService();
const context = { settings, stopwatchService, timerService };
const views = {
  clock: createClockView(context),
  world: createWorldView(context),
  stopwatch: createStopwatchView(context),
  timer: createTimerView(context),
  dates: createDatesView(),
  settings: createSettingsView(context),
};

const links = ROUTES.map(({ id, label, icon }) => {
  const link = element('a', 'nav-item');
  link.href = `#${id}`;
  const indicator = element('span', 'nav-indicator');
  indicator.dataset.icon = icon;
  link.append(indicator, element('span', 'nav-label', label));
  link.addEventListener('click', (event) => {
    // Modified clicks keep their browser meaning (e.g. open in a new tab).
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    goTo(id);
  });
  return link;
});
refs.nav.append(...links);
hydrateIcons(document.body);

const activity = bindActivity({
  links: Object.fromEntries(ROUTES.map(({ id }, i) => [id, links[i]])),
  stopwatchService,
  timerService,
});
bindSystemStatus(context);

const routeId = () => ROUTES.find((route) => `#${route.id}` === location.hash)?.id ?? 'clock';

let current;
function navigate() {
  const id = routeId();
  if (current === views[id]) return;
  current?.hide();
  current = views[id];
  refs.outlet.replaceChildren(current.root);
  refs.title.textContent = current.title;
  activity.setViewTitle(current.title);
  links.forEach((link) => {
    if (link.hash === `#${id}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  current.show();
}

function goTo(id) {
  visit(history, routeId(), id);
  // Going back is asynchronous: in that case 'hashchange' renders the clock.
  navigate();
}

// Section of a browser-added entry, to be visited again once that entry is left.
let pending;
function onHashChange() {
  const id = routeId();
  if (pending) {
    const next = pending;
    pending = undefined;
    goTo(next);
  } else if (!isAnchored(history, id)) {
    pending = id;
    history.back();
    return;
  }
  navigate();
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => showSnackbar('Schermo intero non disponibile'));
}

function isDark() {
  const { theme } = settings.get();
  return theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
}

refs.fullscreen.hidden = !document.fullscreenEnabled;
refs.fullscreen.addEventListener('click', toggleFullscreen);
refs.exitFullscreen.addEventListener('click', toggleFullscreen);
refs.themeToggle.addEventListener('click', () => settings.set({ theme: isDark() ? 'light' : 'dark' }));

const showKeepAwake = () => refs.keepAwake.setAttribute('aria-pressed', String(settings.get().keepAwake));
refs.keepAwake.hidden = !wakeLockSupported();
refs.keepAwake.addEventListener('click', () => settings.set({ keepAwake: !settings.get().keepAwake }));
settings.subscribe(showKeepAwake);
showKeepAwake();

document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  if (event.target.closest?.('input, textarea, select, dialog')) return;
  // Space already activates a focused control.
  if (event.key === ' ' && event.target.closest?.('button, a')) return;
  const key = event.key.toLowerCase();
  const route = ROUTES[Number(key) - 1];
  let action = current.shortcuts?.[key];
  if (route) action = () => goTo(route.id);
  else if (key === 'f') action = toggleFullscreen;
  if (!action) return;
  event.preventDefault();
  action();
});

bindSwipe(refs.outlet, (step) => {
  const route = ROUTES[ROUTES.findIndex(({ id }) => views[id] === current) + step];
  if (route) goTo(route.id);
});

// A running timer restored after reload needs one gesture before it can play sound.
document.addEventListener('pointerdown', () => {
  if (timerService.get().status === 'running') unlockAudio();
});

bindTheme(settings);
bindWakeLock(settings);
settings.subscribe(() => current?.refresh());
window.addEventListener('hashchange', onHashChange);
// Sent by the service worker when a status notification is tapped.
navigator.serviceWorker?.addEventListener('message', ({ data }) => {
  if (data?.route) goTo(data.route);
});
anchor(history, routeId());
navigate();
setupPwa(refs.install);
