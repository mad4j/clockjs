import * as dates from '../core/dates.js';
import { read, write } from '../core/storage.js';
import { formatDate, isoDay } from '../core/time.js';
import {
  byRef, element, hydrateIcons, setSegments, setText, template,
} from '../ui/dom.js';
import { showSnackbar } from '../ui/snackbar.js';

const longDate = (date) => formatDate(new Date(date), 'UTC');

function countdown(item, today) {
  const target = dates.targetDate(item, today);
  const days = dates.daysBetween(today, target);
  const elapsed = dates.elapsedDays(item, today);
  return {
    count: dates.formatDays(days),
    unit: dates.describeDays(days),
    when: longDate(target),
    elapsed: elapsed ? dates.formatDays(elapsed) : '',
    elapsedUnit: elapsed ? dates.describeDays(-elapsed) : '',
    anniversary: elapsed ? `Anniversario ${item.date.split('-').reverse().join('/')}` : '',
  };
}

/** Segment digits with their unit underneath. */
function countBlock(className, digitsClass, text, unit) {
  const digits = element('span', `segments ${digitsClass}`);
  setSegments(digits, text);
  const block = element('span', `date-count ${className}`);
  block.append(digits, element('small', 'supporting', unit));
  return block;
}

export function createDatesView() {
  const root = template(`
    <section class="view date-view">
      <div class="card hero date-hero" data-ref="hero">
        <button type="button" class="icon-btn date-edit" data-ref="editMain" title="Modifica"><span data-icon="edit"></span></button>
        <button type="button" class="icon-btn date-remove" data-ref="removeMain" title="Rimuovi"><span data-icon="close"></span></button>
        <h2 class="date-label" data-ref="label"></h2>
        <p class="date-counts">
          <span class="date-count date-since" data-ref="since"><span class="segments" data-ref="elapsed"></span><small class="supporting" data-ref="elapsedUnit"></small></span>
          <span class="date-count"><span class="date-days segments" data-ref="days"></span><small class="supporting" data-ref="unit"></small></span>
        </p>
        <p class="date" data-ref="when"></p>
        <p class="supporting elapsed" data-ref="anniversary"></p>
      </div>
      <ul class="zone-list" data-ref="list"></ul>
      <p class="empty" data-ref="empty">Nessuna data. Aggiungine una per contare i giorni.</p>
      <button type="button" class="fab" data-ref="add"><span data-icon="add"></span>Aggiungi data</button>
      <dialog class="dialog" data-ref="dialog" aria-labelledby="date-dialog-title">
        <h2 id="date-dialog-title" data-ref="dialogTitle"></h2>
        <form class="dialog-form" data-ref="form">
          <label class="field">Descrizione
            <input type="text" name="label" maxlength="60" pattern=".*\\S.*" required autocomplete="off">
          </label>
          <label class="field">Data
            <input type="date" name="date" min="1000-01-01" max="9999-12-31" required>
          </label>
          <label class="row">Si ripete ogni anno
            <input type="checkbox" class="switch" role="switch" name="yearly">
          </label>
          <div class="dialog-actions">
            <button type="button" class="btn btn-text" data-ref="cancel">Annulla</button>
            <button class="btn btn-filled" data-ref="submit"></button>
          </div>
        </form>
      </dialog>
    </section>`);
  const refs = byRef(root);
  let state = dates.restoreDates(read('dates'));
  let renderedKey;
  let interval;
  let editingId;

  function commit(next) {
    state = next;
    write('dates', state);
    render();
  }

  /** Opens the dialog to add a date, or to change `item` when given. */
  function openDialog(item) {
    editingId = item?.id;
    refs.form.reset();
    if (item) {
      const { label, date, yearly } = refs.form.elements;
      label.value = item.label;
      date.value = item.date;
      yearly.checked = item.yearly;
    }
    setText(refs.dialogTitle, item ? 'Modifica data' : 'Aggiungi data');
    setText(refs.submit, item ? 'Salva' : 'Aggiungi');
    refs.dialog.showModal();
  }

  function remove(item) {
    const index = state.items.indexOf(item);
    const wasMain = state.mainId === item.id;
    commit(dates.removeDate(state, item.id));
    showSnackbar(`${item.label} rimossa`, {
      action: 'Annulla',
      onAction: () => {
        const items = [...state.items];
        items.splice(index, 0, item);
        commit(dates.restoreDates({ ...state, items, mainId: wasMain ? item.id : state.mainId }));
      },
    });
  }

  function iconButton(iconName, label, onClick) {
    const button = element('button', 'icon-btn');
    button.type = 'button';
    button.dataset.icon = iconName;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.addEventListener('click', onClick);
    return button;
  }

  function moveButton(item, step, today, disabled) {
    const up = step < 0;
    const button = iconButton(
      up ? 'arrowUp' : 'arrowDown',
      `Sposta ${up ? 'su' : 'giù'} ${item.label}`,
      () => {
        commit(dates.moveDate(state, item.id, step, today));
        // The list was rebuilt: keep keyboard focus on the date just moved.
        const moved = refs.list.querySelector(`[data-id="${CSS.escape(item.id)}"]`);
        const same = moved.querySelector(`[data-step="${step}"]`);
        (same.disabled ? moved.querySelector(`[data-step="${-step}"]`) : same).focus();
      },
    );
    button.dataset.step = step;
    button.disabled = disabled;
    return button;
  }

  function row(item, today, index, total) {
    const {
      count, unit, when, elapsed, elapsedUnit, anniversary,
    } = countdown(item, today);
    const info = element('div', 'zone-info');
    info.append(element('strong', '', item.label), element('span', 'supporting', when));
    if (anniversary) info.append(element('small', 'supporting elapsed', anniversary));
    const counts = element('div', 'row-counts');
    if (elapsed) counts.append(countBlock('date-since', '', elapsed, elapsedUnit));
    counts.append(countBlock('', 'zone-time', count, unit));
    const actions = element('div', 'row-actions');
    if (total > 1) {
      actions.append(
        moveButton(item, -1, today, index === 0),
        moveButton(item, 1, today, index === total - 1),
      );
    }
    actions.append(
      iconButton('edit', `Modifica ${item.label}`, () => openDialog(item)),
      iconButton('star', `Metti in evidenza ${item.label}`, () => commit(dates.setMain(state, item.id))),
      iconButton('close', `Rimuovi ${item.label}`, () => remove(item)),
    );
    hydrateIcons(actions);
    const li = element('li', 'card zone date-row');
    li.dataset.id = item.id;
    li.append(info, counts, actions);
    return li;
  }

  const main = () => state.items.find((item) => item.id === state.mainId);

  // Cheap to call every second: the DOM is rebuilt only when the data or the day changes.
  function render() {
    const today = isoDay(new Date());
    const key = JSON.stringify([today, state]);
    if (key === renderedKey) return;
    renderedKey = key;
    const highlighted = main();
    refs.hero.hidden = !highlighted;
    refs.empty.hidden = Boolean(highlighted);
    if (highlighted) {
      const {
        count, unit, when, elapsed, elapsedUnit, anniversary,
      } = countdown(highlighted, today);
      setText(refs.label, highlighted.label);
      setSegments(refs.days, count);
      setText(refs.unit, unit);
      setText(refs.when, when);
      setSegments(refs.elapsed, elapsed);
      setText(refs.elapsedUnit, elapsedUnit);
      setText(refs.anniversary, anniversary);
      refs.since.hidden = !elapsed;
      refs.anniversary.hidden = !anniversary;
      refs.editMain.setAttribute('aria-label', `Modifica ${highlighted.label}`);
      refs.removeMain.setAttribute('aria-label', `Rimuovi ${highlighted.label}`);
    }
    const others = dates.listDates(state, today);
    refs.list.replaceChildren(...others.map((item, index) => row(item, today, index, others.length)));
  }

  refs.editMain.addEventListener('click', () => openDialog(main()));
  refs.removeMain.addEventListener('click', () => remove(main()));
  refs.add.addEventListener('click', () => openDialog());
  refs.cancel.addEventListener('click', () => refs.dialog.close());
  refs.form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { label, date, yearly } = Object.fromEntries(new FormData(refs.form));
    const fields = { label, date, yearly: Boolean(yearly) };
    if (editingId) {
      commit(dates.updateDate(state, { ...fields, id: editingId }));
    } else {
      const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      commit(dates.addDate(state, { ...fields, id }));
    }
    refs.dialog.close();
  });

  return {
    title: 'Countdown',
    root,
    show() {
      render();
      clearInterval(interval);
      interval = setInterval(render, 1000);
    },
    hide() {
      clearInterval(interval);
      refs.dialog.close();
    },
    refresh: render,
  };
}
