import * as timer from '../core/timer.js';
import { read, write } from '../core/storage.js';
import { startAlarm, stopAlarm, unlockAudio } from './alarm.js';
import { notify } from './notifications.js';

/** App-wide countdown, so it keeps running (and rings) whichever view is open. */
export function createTimerService(settings, { onExpired }) {
  let state = timer.restoreTimer(read('timer'));
  let timeout;
  const listeners = new Set();

  function commit(next) {
    state = next;
    write('timer', state);
    clearTimeout(timeout);
    // A single timeout is not subject to the intensive throttling of chained timers.
    if (state.status === 'running') timeout = setTimeout(check, Math.max(0, state.endsAt - Date.now()));
    listeners.forEach((listener) => listener(state));
  }

  function check() {
    if (state.status !== 'running') return;
    const next = timer.settle(state, Date.now());
    if (next === state) {
      commit(state);
      return;
    }
    const late = Date.now() - state.endsAt > 60_000;
    commit(next);
    if (!late) {
      startAlarm(settings.get());
      if (settings.get().notifications) notify('Tempo scaduto', 'Il timer è terminato.');
    }
    onExpired({ late });
  }

  document.addEventListener('visibilitychange', check);
  // Deferred so that the caller holds the service before `onExpired` can fire.
  queueMicrotask(() => {
    if (state.status === 'running') check();
  });

  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setDuration(ms) {
      stopAlarm();
      commit(timer.createTimer(ms));
    },
    start() {
      unlockAudio();
      stopAlarm();
      commit(timer.start(state, Date.now()));
    },
    pause: () => commit(timer.pause(state, Date.now())),
    extend: (ms) => commit(timer.extend(state, ms, Date.now())),
    reset() {
      stopAlarm();
      commit(timer.createTimer(state.duration));
    },
  };
}
