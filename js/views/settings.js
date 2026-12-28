import { APP_INFO } from '../core/appInfo.js';
import { ACCENTS } from '../core/settings.js';
import { notificationsSupported, requestNotifications } from '../services/notifications.js';
import { wakeLockSupported } from '../services/wakeLock.js';
import { element, template } from '../ui/dom.js';
import { showSnackbar } from '../ui/snackbar.js';

const SECTIONS = [
  {
    title: 'Orologio',
    switches: [
      ['hour12', 'Formato 12 ore', 'Mostra AM e PM'],
      ['showSeconds', 'Mostra secondi', 'Nella vista orologio'],
      ['showDate', 'Mostra data', 'Sotto l’orario'],
      ['keepAwake', 'Schermo sempre acceso', 'Impedisce lo spegnimento mentre l’app è visibile'],
    ],
  },
  {
    title: 'Timer',
    switches: [
      ['sound', 'Suono', 'Segnale acustico allo scadere'],
      ['notifications', 'Notifiche', 'Avvisa quando l’app è in secondo piano'],
    ],
  },
];

export function createSettingsView({ settings }) {
  const root = template(`
    <section class="view">
      <div class="card group">
        <h2>Aspetto</h2>
        <div class="row">
          <span>Tema</span>
          <div class="segmented" role="group" aria-label="Tema">
            <button type="button" data-theme-option="system">Sistema</button>
            <button type="button" data-theme-option="light">Chiaro</button>
            <button type="button" data-theme-option="dark">Scuro</button>
          </div>
        </div>
        <div class="row">
          <span>Colore</span>
          <div class="swatches" role="group" aria-label="Colore principale"></div>
        </div>
      </div>
    </section>`);
  const themeButtons = root.querySelectorAll('[data-theme-option]');
  themeButtons.forEach((button) => {
    button.addEventListener('click', () => settings.set({ theme: button.dataset.themeOption }));
  });

  const swatches = Object.entries(ACCENTS).map(([id, { label, hue }]) => {
    const button = element('button', 'swatch');
    button.type = 'button';
    button.dataset.accent = id;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.style.setProperty('--swatch-hue', hue);
    button.addEventListener('click', () => settings.set({ accent: id }));
    return button;
  });
  root.querySelector('.swatches').append(...swatches);

  const unsupported = {
    keepAwake: !wakeLockSupported(),
    notifications: !notificationsSupported(),
  };
  const inputs = [];

  for (const { title, switches } of SECTIONS) {
    const group = element('div', 'card group');
    group.append(element('h2', '', title));
    for (const [key, label, description] of switches) {
      const row = element('label', 'row');
      const text = element('span', 'row-text');
      text.append(
        element('span', '', label),
        element('span', 'supporting', unsupported[key] ? 'Non supportato da questo browser' : description),
      );
      const input = element('input', 'switch');
      input.type = 'checkbox';
      input.setAttribute('role', 'switch');
      input.name = key;
      input.disabled = Boolean(unsupported[key]);
      input.addEventListener('change', async () => {
        if (key === 'notifications' && input.checked && !(await requestNotifications())) {
          showSnackbar('Permesso per le notifiche non concesso');
          input.checked = false;
        }
        settings.set({ [key]: input.checked });
      });
      inputs.push(input);
      row.append(text, input);
      group.append(row);
    }
    root.append(group);
  }

  const about = element('div', 'card group');
  about.append(
    element('h2', '', 'Scorciatoie da tastiera'),
    element('p', 'supporting', '1–6 cambia sezione · F schermo intero · Spazio avvia/pausa · L giro · R azzera'),
  );
  root.append(about);

  const info = element('div', 'card group');
  info.append(element('h2', '', 'Informazioni'));
  const buildDate = new Date(APP_INFO.date).toLocaleDateString('it-IT', { dateStyle: 'long', timeZone: 'UTC' });
  for (const [label, value] of [
    ['Versione', APP_INFO.version],
    ['Build', String(APP_INFO.build)],
    ['Data', buildDate],
    ['Autore', APP_INFO.author],
  ]) {
    const row = element('div', 'row');
    row.append(element('span', '', label), element('span', 'supporting', value));
    info.append(row);
  }
  root.append(info);

  function render() {
    const current = settings.get();
    themeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeOption === current.theme)));
    swatches.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.accent === current.accent)));
    inputs.forEach((input) => { input.checked = current[input.name] && !input.disabled; });
  }

  return { title: 'Impostazioni', root, show: render, hide: () => {}, refresh: render };
}
