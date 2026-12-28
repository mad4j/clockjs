import { element } from './dom.js';

let timeout;

export function showSnackbar(message, { action, onAction, duration = 5000 } = {}) {
  const host = document.getElementById('snackbar');
  clearTimeout(timeout);
  const bar = element('div', 'snackbar');
  bar.append(element('span', '', message));
  if (action) {
    const button = element('button', 'btn btn-text', action);
    button.type = 'button';
    button.addEventListener('click', () => {
      host.replaceChildren();
      onAction();
    });
    bar.append(button);
  }
  host.replaceChildren(bar);
  if (duration) timeout = setTimeout(() => host.replaceChildren(), duration);
}
