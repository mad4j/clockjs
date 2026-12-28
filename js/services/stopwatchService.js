import * as stopwatch from '../core/stopwatch.js';
import { read, write } from '../core/storage.js';

/** App-wide stopwatch, so its state can be shown whichever view is open. */
export function createStopwatchService() {
  let state = stopwatch.restoreStopwatch(read('stopwatch'));
  const listeners = new Set();

  function commit(next) {
    state = next;
    write('stopwatch', state);
    listeners.forEach((listener) => listener(state));
  }

  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    toggle: () => commit((state.running ? stopwatch.pause : stopwatch.start)(state, Date.now())),
    lap: () => commit(stopwatch.lap(state, Date.now())),
    reset: () => commit(stopwatch.initialStopwatch()),
  };
}
