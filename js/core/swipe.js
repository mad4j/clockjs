const MIN_DISTANCE = 60;
const MAX_DURATION = 600;

// Points are { x, y, time }. Returns 1 (next section), -1 (previous) or 0 (not a swipe).
export function swipeStep(start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (end.time - start.time > MAX_DURATION) return 0;
  // Mostly horizontal, so that vertical scrolling never changes section.
  if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < 2 * Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}
