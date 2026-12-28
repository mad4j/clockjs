let context;
let repeat;
let autoStop;

// Browsers only allow audio after a user gesture: call this from a click handler.
export function unlockAudio() {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  if (!Context) return;
  context ??= new Context();
  if (context.state === 'suspended') context.resume();
}

function beep() {
  if (!context) return;
  [0, 0.22, 0.44].forEach((offset) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const at = context.currentTime + offset;
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.17);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.18);
  });
}

export function startAlarm({ sound }) {
  stopAlarm();
  const ring = () => {
    if (sound) beep();
    navigator.vibrate?.([200, 100, 200]);
  };
  ring();
  repeat = setInterval(ring, 1500);
  autoStop = setTimeout(stopAlarm, 60_000);
}

export function stopAlarm() {
  if (!repeat) return;
  clearInterval(repeat);
  clearTimeout(autoStop);
  repeat = undefined;
  navigator.vibrate?.(0);
}
