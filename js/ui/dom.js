import { icon } from './icons.js';

export function hydrateIcons(root) {
  root.querySelectorAll('[data-icon]').forEach((el) => el.replaceChildren(icon(el.dataset.icon)));
}

/** Builds a view root from trusted static markup. Never interpolate user data here. */
export function template(html) {
  const node = document.createElement('template');
  node.innerHTML = html.trim();
  hydrateIcons(node.content);
  return node.content.firstElementChild;
}

export function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

// Writes only on change, to avoid needless layout work and screen reader noise.
export function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

/** Like setText, but wraps ':', ',' and '.' so CSS can draw them as square segments. */
export function setSegments(el, text) {
  if (el.textContent === text) return;
  const classes = { ':': 'colon', ',': 'comma', '.': 'comma' };
  el.replaceChildren(...text.split(/([:,.])/).map((part) => (
    classes[part] ? element('span', classes[part], part) : part
  )));
}

/** Fills a button with an icon and a label, only when the label changes. */
export function setButton(button, iconName, label) {
  if (button.textContent === label) return;
  const host = element('span');
  host.append(icon(iconName));
  button.replaceChildren(host, label);
}

export const byRef = (root) => Object.fromEntries(
  [...root.querySelectorAll('[data-ref]')].map((el) => [el.dataset.ref, el]),
);
