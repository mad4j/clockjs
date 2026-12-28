// The history holds at most the clock plus one section above it, so that "back"
// returns to the clock and, from there, leaves the app.
const HOME = 'clock';
const ABOVE = { aboveHome: true };

export function visit(history, from, to) {
  if (from === HOME) {
    if (to !== HOME) history.pushState(ABOVE, '', `#${to}`);
  } else if (to === HOME) history.back();
  else history.replaceState(ABOVE, '', `#${to}`);
}

// False for a section entry added by the browser (shortcut, typed address), not by `visit`.
export const isAnchored = (history, id) => id === HOME || Boolean(history.state?.aboveHome);

// Puts the clock under a section the app was launched on.
export function anchor(history, id) {
  if (isAnchored(history, id)) return;
  history.replaceState(null, '', `#${HOME}`);
  history.pushState(ABOVE, '', `#${id}`);
}
