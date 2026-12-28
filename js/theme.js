import { ACCENTS } from './core/settings.js';

function cssColorToHex(color) {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function bindTheme(settings) {
  const meta = document.querySelector('meta[name="theme-color"]');

  function apply() {
    const { theme, accent } = settings.get();
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.setProperty('--hue', ACCENTS[accent].hue);
    // Keeps the installed app's title bar in sync with the page.
    meta.content = cssColorToHex(getComputedStyle(document.body).backgroundColor);
  }

  settings.subscribe(apply);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply);
  apply();
}
