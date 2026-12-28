// Immutable stopwatch state based on timestamps, so it survives reloads and throttled tabs.

export const initialStopwatch = () => ({ running: false, startedAt: 0, accumulated: 0, laps: [] });

export function elapsed(state, now) {
  return state.accumulated + (state.running ? Math.max(0, now - state.startedAt) : 0);
}

export function start(state, now) {
  return state.running ? state : { ...state, running: true, startedAt: now };
}

export function pause(state, now) {
  return state.running ? { ...state, running: false, accumulated: elapsed(state, now) } : state;
}

export function lap(state, now) {
  return state.running ? { ...state, laps: [...state.laps, elapsed(state, now)] } : state;
}

/** Laps with their own duration, flagging fastest and slowest once there are at least two. */
export function lapDetails({ laps }) {
  const details = laps.map((total, i) => ({ number: i + 1, total, duration: total - (laps[i - 1] ?? 0) }));
  if (details.length < 2) return details;
  const durations = details.map((d) => d.duration);
  const min = Math.min(...durations);
  const max = Math.max(...durations);
  return details.map((d) => ({
    ...d,
    best: max !== min && d.duration === min,
    worst: max !== min && d.duration === max,
  }));
}

export function restoreStopwatch(raw) {
  const valid = raw && Number.isFinite(raw.startedAt) && Number.isFinite(raw.accumulated)
    && Array.isArray(raw.laps) && raw.laps.every(Number.isFinite);
  return valid
    ? { running: raw.running === true, startedAt: raw.startedAt, accumulated: raw.accumulated, laps: raw.laps }
    : initialStopwatch();
}
