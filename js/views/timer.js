import { remaining } from '../core/timer.js';
import { formatDuration, pad, splitDuration } from '../core/time.js';
import {
  byRef, element, setButton, setSegments, setText, template,
} from '../ui/dom.js';

const PRESETS = [1, 3, 5, 10, 15, 25, 45, 60];

export function createTimerView({ timerService }) {
  const root = template(`
    <section class="view view-center view-fit">
      <div class="card hero">
        <form class="duration" data-ref="form">
          <label><input type="number" inputmode="numeric" min="0" max="99" data-ref="hours"><span>ore</span></label>
          <span class="colon" aria-hidden="true">:</span>
          <label><input type="number" inputmode="numeric" min="0" max="59" data-ref="minutes"><span>minuti</span></label>
          <span class="colon" aria-hidden="true">:</span>
          <label><input type="number" inputmode="numeric" min="0" max="59" data-ref="seconds"><span>secondi</span></label>
        </form>
        <div class="chips" data-ref="presets" role="group" aria-label="Durate rapide"></div>
        <div class="ring" data-ref="ring">
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <circle class="ring-track" cx="100" cy="100" r="92" />
            <circle class="ring-value" data-ref="progress" cx="100" cy="100" r="92" pathLength="100" transform="rotate(-90 100 100)" />
            <circle class="ring-ticks" cx="100" cy="100" r="92" pathLength="60" transform="rotate(-90 100 100)" />
            <circle class="ring-ticks ring-ticks-major" cx="100" cy="100" r="92" pathLength="12" transform="rotate(-90 100 100)" />
          </svg>
          <div class="ring-label">
            <span class="ring-time segments" data-ref="readout" role="timer"></span>
            <span class="supporting" data-ref="status"></span>
          </div>
        </div>
        <div class="controls">
          <button type="button" class="btn btn-tonal" data-ref="reset"><span data-icon="reset"></span>Annulla</button>
          <button type="button" class="btn btn-filled btn-large" data-ref="toggle"></button>
          <button type="button" class="btn btn-tonal" data-ref="extend"><span data-icon="add"></span>1 min</button>
        </div>
      </div>
    </section>`);
  const refs = byRef(root);
  const inputs = [refs.hours, refs.minutes, refs.seconds];
  let interval;

  refs.presets.append(...PRESETS.map((minutes) => {
    const button = element('button', 'chip chip-action', `${minutes} min`);
    button.type = 'button';
    button.addEventListener('click', () => {
      timerService.setDuration(minutes * 60_000);
      fillInputs();
    });
    return button;
  }));

  function fillInputs() {
    const d = splitDuration(timerService.get().duration);
    [d.hours, d.minutes, d.seconds].forEach((value, i) => { inputs[i].value = pad(value); });
  }

  function readInputs() {
    const [h, m, s] = inputs.map((input) => Math.max(0, Math.floor(Number(input.value) || 0)));
    return (h * 3600 + m * 60 + s) * 1000;
  }

  function render() {
    const state = timerService.get();
    const idle = state.status === 'idle';
    const running = state.status === 'running';
    const active = running || state.status === 'paused';
    const left = remaining(state, Date.now());
    refs.form.hidden = !idle;
    refs.presets.hidden = !idle;
    refs.ring.hidden = idle;
    refs.extend.disabled = !active;
    refs.reset.disabled = idle;
    setSegments(refs.readout, formatDuration(left, { roundUp: true }));
    setText(refs.status, { paused: 'In pausa', done: 'Tempo scaduto' }[state.status] ?? '');
    refs.progress.setAttribute('stroke-dasharray', `${state.total ? (left / state.total) * 100 : 0} 100`);
    refs.ring.classList.toggle('done', state.status === 'done');
    const label = running ? 'Pausa' : state.status === 'paused' ? 'Riprendi' : 'Avvia';
    setButton(refs.toggle, running ? 'pause' : 'play', label);
    refs.toggle.disabled = state.status === 'done' ? false : idle && state.duration === 0;
  }

  function toggle() {
    const { status } = timerService.get();
    if (status === 'running') timerService.pause();
    else timerService.start();
  }

  refs.form.addEventListener('input', () => timerService.setDuration(readInputs()));
  refs.form.addEventListener('change', fillInputs);
  refs.form.addEventListener('submit', (event) => event.preventDefault());
  refs.form.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      timerService.start();
    }
  });
  inputs.forEach((input) => input.addEventListener('focus', () => input.select()));
  refs.toggle.addEventListener('click', toggle);
  refs.reset.addEventListener('click', () => {
    timerService.reset();
    fillInputs();
  });
  refs.extend.addEventListener('click', () => timerService.extend(60_000));
  timerService.subscribe(render);

  return {
    title: 'Timer',
    root,
    shortcuts: {
      ' ': toggle,
      r: () => {
        timerService.reset();
        fillInputs();
      },
    },
    show() {
      fillInputs();
      render();
      clearInterval(interval);
      interval = setInterval(render, 100);
    },
    hide: () => clearInterval(interval),
    refresh: render,
  };
}
