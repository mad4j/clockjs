import { swipeStep } from '../core/swipe.js';

// Screen edges are left to the system "back" gestures.
const EDGE = 24;

const point = ({ clientX, clientY }, { timeStamp }) => ({ x: clientX, y: clientY, time: timeStamp });

export function bindSwipe(target, onSwipe) {
  let start = null;
  target.addEventListener('touchstart', (event) => {
    const [touch] = event.touches;
    const ignored = event.touches.length > 1
      // When zoomed in, a horizontal drag pans the page.
      || window.visualViewport?.scale > 1
      || touch.clientX < EDGE || touch.clientX > window.innerWidth - EDGE
      || event.target.closest('input, textarea, select, dialog');
    start = ignored ? null : point(touch, event);
  }, { passive: true });
  target.addEventListener('touchcancel', () => { start = null; });
  target.addEventListener('touchend', (event) => {
    if (!start) return;
    const step = swipeStep(start, point(event.changedTouches[0], event));
    start = null;
    if (step) onSwipe(step);
  });
}
