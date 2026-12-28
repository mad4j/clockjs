// What the stopwatch and the countdown are doing, to be shown outside their own views.

import { elapsed } from './stopwatch.js';
import { formatDuration } from './time.js';
import { remaining } from './timer.js';

const MARKS = { stopwatch: '⏱', timer: '⏳' };

/** `{ status: 'running' | 'paused', time }`, or null when the stopwatch is at zero. */
export function stopwatchActivity(state, now) {
  if (!state.running && !state.accumulated) return null;
  return { status: state.running ? 'running' : 'paused', time: formatDuration(elapsed(state, now)) };
}

/** `{ status: 'running' | 'paused' | 'done', time }`, or null when no countdown is set off. */
export function timerActivity(state, now) {
  if (state.status === 'idle') return null;
  return { status: state.status, time: formatDuration(remaining(state, now), { roundUp: true }) };
}

/** Times come first, so they stay readable in a truncated tab or taskbar entry. */
export function windowTitle(activities, viewTitle) {
  const times = Object.entries(activities)
    .filter(([, activity]) => activity)
    .map(([id, { status, time }]) => `${MARKS[id]} ${time}${status === 'paused' ? ' ⏸' : ''}`);
  return [...times, `${viewTitle} · ClockJS`].join(' · ');
}

// Notification texts are never refreshed, so they must stay true as time passes.

export function stopwatchNotice(state, now, clock) {
  const activity = stopwatchActivity(state, now);
  if (!activity) return null;
  return activity.status === 'running'
    ? { title: 'Cronometro in corso', body: `${activity.time} alle ${clock(now)}` }
    : { title: 'Cronometro in pausa', body: activity.time };
}

export function timerNotice(state, now, clock) {
  if (state.status === 'running') return { title: 'Timer in corso', body: `Termina alle ${clock(state.endsAt)}` };
  if (state.status !== 'paused') return null;
  return { title: 'Timer in pausa', body: `${timerActivity(state, now).time} rimanenti` };
}
