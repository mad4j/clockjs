import { cityCatalogue, cityName, cityZone } from '../core/cities.js';
import {
  clockText, describeDay, describeDifference, isDaylightSaving, sortByOffset, zoneDifference,
  zonedParts,
} from '../core/time.js';
import {
  byRef, element, hydrateIcons, setSegments, setText, template,
} from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { showSnackbar } from '../ui/snackbar.js';

const normalize = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function dstBadge() {
  const badge = element('span', 'dst');
  badge.setAttribute('role', 'img');
  badge.setAttribute('aria-label', 'Ora legale');
  badge.title = 'Ora legale';
  badge.append(icon('daylight'));
  return badge;
}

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
  const catalogue = cityCatalogue(Intl.supportedValuesOf?.('timeZone'));
  let available = [];
  let rows = [];
  let renderedKey;
  let renderedOrder;
  let timeout;

  function buildList() {
    const { zones } = settings.get();
    const key = zones.join();
    if (key === renderedKey) return;
    renderedKey = key;
    renderedOrder = undefined;
    rows = zones.map((id) => {
      const name = cityName(id);
      const zone = cityZone(id);
      const item = element('li', 'card zone');
      const info = element('div', 'zone-info');
      const meta = element('span', 'supporting');
      const offset = element('span');
      const dst = dstBadge();
      meta.append(offset, dst);
      info.append(element('strong', '', name), meta);
      const time = element('span', 'zone-time');
      const digits = element('span', 'segments');
      const period = element('span', 'period');
      time.append(digits, period);
      const remove = element('button', 'icon-btn');
      remove.type = 'button';
      remove.dataset.icon = 'close';
      remove.setAttribute('aria-label', `Rimuovi ${name}`);
      remove.addEventListener('click', () => removeCity(id));
      const actions = element('div');
      actions.append(remove);
      hydrateIcons(actions);
      item.append(info, time, actions);
      return { id, name, zone, item, offset, dst, digits, period };
    });
    refs.empty.hidden = rows.length > 0;
  }

  // Offsets change with daylight saving time, so the order is checked at every render.
  function orderList(now) {
    const sorted = sortByOffset(now, rows);
    const order = sorted.map((row) => row.id).join();
    if (order === renderedOrder) return;
    renderedOrder = order;
    refs.list.replaceChildren(...sorted.map((row) => row.item));
  }

  function removeCity(id) {
    settings.set({ zones: settings.get().zones.filter((other) => other !== id) });
    showSnackbar(`${cityName(id)} rimossa`, {
      action: 'Annulla',
      onAction: () => settings.set({ zones: [...settings.get().zones, id] }),
    });
  }

  function render() {
    buildList();
    const now = new Date();
    const { hour12 } = settings.get();
    orderList(now);
    for (const { zone, offset, dst, digits, period } of rows) {
      const text = clockText(zonedParts(now, zone), { hour12 });
      setSegments(digits, `${text.hours}:${text.minutes}`);
      setText(period, text.period);
      setText(offset, `${describeDay(now, zone)} · ${describeDifference(zoneDifference(now, zone))}`);
      dst.hidden = !isDaylightSaving(now, zone);
    }
  }

  // Built once per opening of the dialog: typing only filters these items.
  function buildOptions() {
    const now = new Date();
    const selected = new Set(settings.get().zones);
    const daylight = new Map();
    const cities = sortByOffset(now, catalogue.filter((city) => !selected.has(city.id)));
    available = cities.map(({ id, name, zone }) => {
      if (!daylight.has(zone)) daylight.set(zone, isDaylightSaving(now, zone));
      const zoneLabel = zone.replaceAll('_', ' ');
      const button = element('button', 'option');
      button.type = 'button';
      const meta = element('span', 'supporting');
      meta.append(describeDifference(zoneDifference(now, zone)));
      if (daylight.get(zone)) meta.append(dstBadge());
      meta.append(` · ${zoneLabel}`);
      button.append(element('strong', '', name), meta);
      button.addEventListener('click', () => {
        settings.set({ zones: [...settings.get().zones, id] });
        refs.dialog.close();
      });
      const item = element('li');
      item.append(button);
      return { item, search: normalize(`${name} ${zoneLabel}`) };
    });
  }

  function renderOptions() {
    const query = normalize(refs.query.value.trim());
    const matches = available.filter((option) => option.search.includes(query));
    refs.options.replaceChildren(...matches.map((option) => option.item));
    if (!matches.length) refs.options.append(element('li', 'empty', 'Nessun risultato'));
  }

  refs.add.addEventListener('click', () => {
    refs.query.value = '';
    buildOptions();
    renderOptions();
    refs.dialog.showModal();
    refs.options.scrollTop = 0;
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
