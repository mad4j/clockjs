// Immutable countdown state. Status: 'idle' | 'running' | 'paused' | 'done'.

export const MAX_DURATION = (99 * 3600 + 59 * 60 + 59) * 1000;

const clamp = (ms) => Math.min(MAX_DURATION, Math.max(0, ms));

export function createTimer(duration = 5 * 60_000) {
  const safe = clamp(duration);
  return { status: 'idle', duration: safe, total: safe, remaining: safe, endsAt: 0 };
}

export function remaining(state, now) {
  return state.status === 'running' ? Math.max(0, state.endsAt - now) : state.remaining;
}

export function start(state, now) {
  if (state.status === 'running') return state;
  const resuming = state.status === 'paused';
  const left = resuming ? state.remaining : state.duration;
  if (left <= 0) return state;
  return { ...state, status: 'running', total: resuming ? state.total : left, remaining: left, endsAt: now + left };
}

export function pause(state, now) {
  return state.status === 'running'
    ? { ...state, status: 'paused', remaining: remaining(state, now) }
    : state;
}

export function extend(state, ms, now) {
  if (state.status !== 'running' && state.status !== 'paused') return state;
  const left = clamp(remaining(state, now) + ms);
  return { ...state, remaining: left, endsAt: now + left, total: Math.max(state.total, left) };
}

export function settle(state, now) {
  return state.status === 'running' && now >= state.endsAt
    ? { ...state, status: 'done', remaining: 0 }
    : state;
}

export function restoreTimer(raw) {
  const statuses = ['idle', 'running', 'paused', 'done'];
  const valid = raw && statuses.includes(raw.status)
    && ['duration', 'total', 'remaining', 'endsAt'].every((key) => Number.isFinite(raw[key]));
  return valid ? { ...raw } : createTimer();
}
