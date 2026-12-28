import { clockText, formatDate, handAngles, zonedParts } from '../core/time.js';
import { byRef, setText, template } from '../ui/dom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function drawDial(dial) {
  for (let i = 0; i < 60; i += 1) {
    const major = i % 5 === 0;
    const tick = document.createElementNS(SVG_NS, 'line');
    tick.setAttribute('class', major ? 'tick tick-major' : 'tick');
    tick.setAttribute('x1', '100');
    tick.setAttribute('x2', '100');
    tick.setAttribute('y1', '10');
    tick.setAttribute('y2', major ? '19' : '14');
    tick.setAttribute('transform', `rotate(${i * 6} 100 100)`);
    dial.append(tick);
  }
}

export function createClockView({ settings }) {
  const root = template(`
    <section class="view view-center view-clock">
      <div class="segmented" role="group" aria-label="Stile orologio">
        <button type="button" data-style="digital">Digitale</button>
        <button type="button" data-style="analog">Analogico</button>
      </div>
      <div class="card hero">
        <div class="digital" data-ref="digital" role="timer">
          <span data-ref="hours"></span><span class="colon">:</span><span data-ref="minutes"></span>
          <span data-ref="secondsGroup"><span class="colon">:</span><span data-ref="seconds"></span></span>
          <span class="period" data-ref="period"></span>
        </div>
        <svg class="analog" data-ref="analog" viewBox="0 0 200 200" role="img">
          <circle class="face" cx="100" cy="100" r="96" />
          <g data-ref="dial"></g>
          <line class="hand hand-hour" data-ref="hourHand" x1="100" y1="110" x2="100" y2="52" />
          <line class="hand hand-minute" data-ref="minuteHand" x1="100" y1="114" x2="100" y2="28" />
          <line class="hand hand-second" data-ref="secondHand" x1="100" y1="122" x2="100" y2="20" />
          <circle class="pin" cx="100" cy="100" r="4" />
        </svg>
        <p class="date" data-ref="date"></p>
        <p class="chip" data-ref="zone"></p>
      </div>
    </section>`);
  const refs = byRef(root);
  const styleButtons = root.querySelectorAll('[data-style]');
  let timeout;

  drawDial(refs.dial);
  styleButtons.forEach((button) => {
    button.addEventListener('click', () => settings.set({ clockStyle: button.dataset.style }));
  });

  function render() {
    const { clockStyle, hour12, showSeconds, showDate } = settings.get();
    const now = new Date();
    const parts = zonedParts(now);
    const text = clockText(parts, { hour12 });
    const spoken = `${text.hours}:${text.minutes} ${text.period}`.trim();

    styleButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.style === clockStyle)));
    refs.digital.hidden = clockStyle !== 'digital';
    refs.analog.toggleAttribute('hidden', clockStyle !== 'analog');
    refs.digital.classList.toggle('with-seconds', showSeconds);
    refs.digital.classList.toggle('with-period', hour12);
    refs.digital.setAttribute('aria-label', spoken);
    refs.analog.setAttribute('aria-label', spoken);
    setText(refs.hours, text.hours);
    setText(refs.minutes, text.minutes);
    setText(refs.seconds, text.seconds);
    setText(refs.period, text.period);
    refs.secondsGroup.hidden = !showSeconds;

    const angles = handAngles(parts);
    for (const name of ['hour', 'minute', 'second']) {
      refs[`${name}Hand`].setAttribute('transform', `rotate(${angles[name]} 100 100)`);
    }
    refs.secondHand.toggleAttribute('hidden', !showSeconds);

    refs.date.hidden = !showDate;
    setText(refs.date, formatDate(now));
    setText(refs.zone, Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll('_', ' '));
  }

  function tick() {
    render();
    // Align to the next second boundary.
    timeout = setTimeout(tick, 1000 - (Date.now() % 1000));
  }

  return {
    title: 'Orologio',
    root,
    show() {
      clearTimeout(timeout);
      tick();
    },
    hide: () => clearTimeout(timeout),
    refresh: render,
  };
}
