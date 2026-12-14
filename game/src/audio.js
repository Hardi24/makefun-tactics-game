// Every sound is synthesised on the spot: short tones and filtered noise,
// no audio files. The context wakes on the first click or key press.

let ctx = null;
let muted = false;

export function wakeAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freqFrom, freqTo, seconds, type, gainPeak, delay) {
  if (!ctx || muted) return;
  const start = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), start + seconds);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

function noiseBurst(seconds, filterFreq, gainPeak, delay) {
  if (!ctx || muted) return;
  const start = ctx.currentTime + (delay || 0);
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainPeak, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

export const sfx = {
  select() { tone(660, 880, 0.07, 'sine', 0.05); },
  step() { noiseBurst(0.05, 500, 0.03); },
  slash() { noiseBurst(0.14, 2600, 0.12); tone(900, 300, 0.12, 'sawtooth', 0.03); },
  bow() { tone(1200, 500, 0.1, 'triangle', 0.06); noiseBurst(0.08, 3400, 0.05); },
  spell() { tone(300, 1400, 0.22, 'sine', 0.07); },
  blast() { noiseBurst(0.45, 220, 0.22); tone(160, 45, 0.45, 'sine', 0.18); },
  heal() { tone(523, 523, 0.16, 'sine', 0.06); tone(784, 784, 0.22, 'sine', 0.06, 0.1); },
  hurt() { tone(220, 110, 0.14, 'square', 0.05); },
  miss() { noiseBurst(0.12, 1800, 0.05); },
  fall() { tone(392, 98, 0.5, 'triangle', 0.09); },
  turn() { tone(880, 880, 0.06, 'sine', 0.035); },
  denied() { tone(180, 140, 0.12, 'square', 0.04); },
  victory() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => tone(n, n, 0.32, 'triangle', 0.08, i * 0.13));
  },
  defeat() {
    const notes = [392, 330, 262, 196];
    notes.forEach((n, i) => tone(n, n, 0.4, 'triangle', 0.08, i * 0.16));
  },
};
