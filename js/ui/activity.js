import { stopwatchActivity, timerActivity, windowTitle } from '../core/activity.js';
import { setSegments } from './dom.js';

const SPOKEN = { running: 'in corso', paused: 'in pausa', done: 'tempo scaduto' };

/**
 * Keeps the navigation items and the window title in step with stopwatch and timer.
 * `links` maps route ids to navigation links holding a `.nav-label`.
 */
export function bindActivity({ links, stopwatchService, timerService }) {
  const sources = {
    stopwatch: { service: stopwatchService, read: stopwatchActivity },
    timer: { service: timerService, read: timerActivity },
  };
  const names = Object.fromEntries(
    Object.keys(sources).map((id) => [id, links[id].querySelector('.nav-label').textContent]),
  );
  let viewTitle = '';
  let ticker;

  function render() {
    const now = Date.now();
    const activities = {};
    for (const [id, { service, read }] of Object.entries(sources)) {
      const activity = read(service.get(), now);
      const link = links[id];
      const label = link.querySelector('.nav-label');
      activities[id] = activity;
      label.classList.toggle('segments', Boolean(activity));
      setSegments(label, activity?.time ?? names[id]);
      if (activity) {
        link.dataset.activity = activity.status;
        link.setAttribute('aria-label', `${names[id]}, ${SPOKEN[activity.status]}, ${activity.time}`);
      } else {
        delete link.dataset.activity;
        link.removeAttribute('aria-label');
      }
    }
    const title = windowTitle(activities, viewTitle);
    if (document.title !== title) document.title = title;

    const ticking = Object.values(activities).some((activity) => activity?.status === 'running');
    if (ticking && !ticker) {
      ticker = new Worker(new URL('../services/ticker.js', import.meta.url));
      ticker.addEventListener('message', render);
    } else if (!ticking && ticker) {
      ticker.terminate();
      ticker = undefined;
    }
  }

  stopwatchService.subscribe(render);
  timerService.subscribe(render);
  document.addEventListener('visibilitychange', render);

  return {
    setViewTitle(title) {
      viewTitle = title;
      render();
    },
  };
}
