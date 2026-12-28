import * as stopwatch from '../core/stopwatch.js';
import { read, write } from '../core/storage.js';
import { formatDuration } from '../core/time.js';
import {
  byRef, element, setButton, setSegments, template,
} from '../ui/dom.js';

export function createStopwatchView() {
  const root = template(`
    <section class="view view-center">
      <div class="card hero">
        <p class="readout segments" data-ref="readout" role="timer"></p>
        <div class="controls">
          <button type="button" class="btn btn-tonal" data-ref="reset"><span data-icon="reset"></span>Azzera</button>
          <button type="button" class="btn btn-filled btn-large" data-ref="toggle"></button>
          <button type="button" class="btn btn-tonal" data-ref="lap"><span data-icon="flag"></span>Giro</button>
        </div>
      </div>
      <div class="card laps" data-ref="lapsCard">
        <table>
          <thead><tr><th scope="col">Giro</th><th scope="col">Durata</th><th scope="col">Totale</th></tr></thead>
          <tbody data-ref="laps"></tbody>
        </table>
      </div>
    </section>`);
  const refs = byRef(root);
  let state = stopwatch.restoreStopwatch(read('stopwatch'));
  let frame;

  function renderTime() {
    setSegments(refs.readout, formatDuration(stopwatch.elapsed(state, Date.now()), { centis: true }));
  }

  function timeCell(ms) {
    const cell = element('td', 'segments');
    setSegments(cell, formatDuration(ms, { centis: true }));
    return cell;
  }

  function renderLaps() {
    refs.lapsCard.hidden = state.laps.length === 0;
    refs.laps.replaceChildren(...stopwatch.lapDetails(state).reverse().map((lap) => {
      const row = element('tr', lap.best ? 'best' : lap.worst ? 'worst' : '');
      const number = element('td', '', String(lap.number));
      if (lap.best || lap.worst) number.append(element('span', 'badge', lap.best ? 'Migliore' : 'Peggiore'));
      row.append(number, timeCell(lap.duration), timeCell(lap.total));
      return row;
    }));
  }

  function renderControls() {
    const label = state.running ? 'Pausa' : state.accumulated ? 'Riprendi' : 'Avvia';
    setButton(refs.toggle, state.running ? 'pause' : 'play', label);
    refs.lap.disabled = !state.running;
    refs.reset.disabled = !state.running && !state.accumulated;
  }

  function animate() {
    cancelAnimationFrame(frame);
    renderTime();
    if (state.running) frame = requestAnimationFrame(animate);
  }

  function commit(next) {
    state = next;
    write('stopwatch', state);
    renderControls();
    renderLaps();
    animate();
  }

  const toggle = () => commit((state.running ? stopwatch.pause : stopwatch.start)(state, Date.now()));
  const lap = () => commit(stopwatch.lap(state, Date.now()));
  const reset = () => commit(stopwatch.initialStopwatch());

  refs.toggle.addEventListener('click', toggle);
  refs.lap.addEventListener('click', lap);
  refs.reset.addEventListener('click', reset);

  return {
    title: 'Cronometro',
    root,
    shortcuts: { ' ': toggle, l: lap, r: reset },
    show() {
      renderControls();
      renderLaps();
      animate();
    },
    hide: () => cancelAnimationFrame(frame),
    refresh: () => {},
  };
}
