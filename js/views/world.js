import {
  cityName, clockText, describeDay, describeDifference, zoneDifference, zonedParts,
} from '../core/time.js';
import {
  byRef, element, hydrateIcons, setSegments, setText, template,
} from '../ui/dom.js';
import { showSnackbar } from '../ui/snackbar.js';

const normalize = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function createWorldView({ settings }) {
  const root = template(`
    <section class="view">
      <ul class="zone-list" data-ref="list"></ul>
      <p class="empty" data-ref="empty">Nessuna città. Aggiungine una per confrontare i fusi orari.</p>
      <button type="button" class="fab" data-ref="add"><span data-icon="add"></span>Aggiungi città</button>
      <dialog class="dialog" data-ref="dialog" aria-labelledby="zone-dialog-title">
        <h2 id="zone-dialog-title">Aggiungi città</h2>
        <label class="search"><span data-icon="search"></span>
          <input type="search" data-ref="query" placeholder="Cerca città o fuso orario" aria-label="Cerca città o fuso orario" autocomplete="off">
        </label>
        <ul class="options" data-ref="options"></ul>
        <div class="dialog-actions"><button type="button" class="btn btn-text" data-ref="cancel">Annulla</button></div>
      </dialog>
    </section>`);
  const refs = byRef(root);
  const allZones = Intl.supportedValuesOf?.('timeZone') ?? [];
  let rows = [];
  let renderedKey;
  let timeout;

  function buildList() {
    const { zones } = settings.get();
    const key = zones.join();
    if (key === renderedKey) return;
    renderedKey = key;
    rows = zones.map((zone) => {
      const item = element('li', 'card zone');
      const info = element('div', 'zone-info');
      const meta = element('span', 'supporting');
      info.append(element('strong', '', cityName(zone)), meta);
      const time = element('span', 'zone-time');
      const digits = element('span', 'segments');
      const period = element('span', 'period');
      time.append(digits, period);
      const remove = element('button', 'icon-btn');
      remove.type = 'button';
      remove.dataset.icon = 'close';
      remove.setAttribute('aria-label', `Rimuovi ${cityName(zone)}`);
      remove.addEventListener('click', () => removeZone(zone));
      const actions = element('div');
      actions.append(remove);
      hydrateIcons(actions);
      item.append(info, time, actions);
      return { zone, item, meta, digits, period };
    });
    refs.list.replaceChildren(...rows.map((row) => row.item));
    refs.empty.hidden = rows.length > 0;
  }

  function removeZone(zone) {
    const index = settings.get().zones.indexOf(zone);
    settings.set({ zones: settings.get().zones.filter((z) => z !== zone) });
    showSnackbar(`${cityName(zone)} rimossa`, {
      action: 'Annulla',
      onAction: () => {
        const zones = [...settings.get().zones];
        zones.splice(index, 0, zone);
        settings.set({ zones });
      },
    });
  }

  function render() {
    buildList();
    const now = new Date();
    const { hour12 } = settings.get();
    for (const { zone, meta, digits, period } of rows) {
      const text = clockText(zonedParts(now, zone), { hour12 });
      setSegments(digits, `${text.hours}:${text.minutes}`);
      setText(period, text.period);
      setText(meta, `${describeDay(now, zone)} · ${describeDifference(zoneDifference(now, zone))}`);
    }
  }

  function renderOptions() {
    const query = normalize(refs.query.value.trim());
    const selected = new Set(settings.get().zones);
    const matches = allZones
      .filter((zone) => !selected.has(zone))
      .filter((zone) => normalize(`${cityName(zone)} ${zone.replaceAll('_', ' ')}`).includes(query))
      .slice(0, 50);
    refs.options.replaceChildren(...matches.map((zone) => {
      const button = element('button', 'option');
      button.type = 'button';
      button.append(element('strong', '', cityName(zone)), element('span', 'supporting', zone.replaceAll('_', ' ')));
      button.addEventListener('click', () => {
        settings.set({ zones: [...settings.get().zones, zone] });
        refs.dialog.close();
      });
      const item = element('li');
      item.append(button);
      return item;
    }));
    if (!matches.length) refs.options.append(element('li', 'empty', 'Nessun risultato'));
  }

  refs.add.addEventListener('click', () => {
    refs.query.value = '';
    renderOptions();
    refs.dialog.showModal();
    refs.query.focus();
  });
  refs.cancel.addEventListener('click', () => refs.dialog.close());
  refs.query.addEventListener('input', renderOptions);

  function tick() {
    render();
    timeout = setTimeout(tick, 1000 - (Date.now() % 1000));
  }

  return {
    title: 'Ora nel mondo',
    root,
    show() {
      clearTimeout(timeout);
      tick();
    },
    hide() {
      clearTimeout(timeout);
      refs.dialog.close();
    },
    refresh: render,
  };
}
