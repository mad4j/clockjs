import * as stopwatch from '../core/stopwatch.js';
import { formatDuration } from '../core/time.js';
import {
  byRef, element, setButton, setSegments, template,
} from '../ui/dom.js';

export function createStopwatchView({ stopwatchService }) {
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
  let frame;

  function renderTime() {
    const ms = stopwatch.elapsed(stopwatchService.get(), Date.now());
    setSegments(refs.readout, formatDuration(ms, { centis: true }));
  }

  function timeCell(ms) {
    const cell = element('td', 'segments');
    setSegments(cell, formatDuration(ms, { centis: true }));
    return cell;
  }

  function renderLaps() {
    const state = stopwatchService.get();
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
    const state = stopwatchService.get();
    const label = state.running ? 'Pausa' : state.accumulated ? 'Riprendi' : 'Avvia';
    setButton(refs.toggle, state.running ? 'pause' : 'play', label);
    refs.lap.disabled = !state.running;
    refs.reset.disabled = !state.running && !state.accumulated;
  }

  function animate() {
    cancelAnimationFrame(frame);
    renderTime();
    if (stopwatchService.get().running) frame = requestAnimationFrame(animate);
  }

  function render() {
    renderControls();
    renderLaps();
    animate();
  }

  const { toggle, lap, reset } = stopwatchService;

  refs.toggle.addEventListener('click', toggle);
  refs.lap.addEventListener('click', lap);
  refs.reset.addEventListener('click', reset);
  // The state only changes through this view's controls, so it is visible when this runs.
  stopwatchService.subscribe(render);

  return {
    title: 'Cronometro',
    root,
    shortcuts: { ' ': toggle, l: lap, r: reset },
    show: render,
    hide: () => cancelAnimationFrame(frame),
    refresh: () => {},
  };
}
