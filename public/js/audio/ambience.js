// The rainforest: flowing water, wind in the leaves, insects, and birds that call now and then.
// Everything is generated live from endless noise and random timing, so there's no recording
// to loop and no join to hear.
import { bus, context, levelOf, onChange, playing } from './engine.js';

let scene = null;
let depth = 0;

function noiseBuffer(seconds) {
  const ctx = context();
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Filtered noise whose volume slowly rises and falls. */
function wash(target, buffer, { type, freq, q = 0.7, level, swell = 0, every = 10, pan = 0 }) {
  const ctx = context();
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.value = level;
  const lfo = ctx.createOscillator();
  const amount = ctx.createGain();
  lfo.frequency.value = 1 / every;
  amount.gain.value = level * swell;
  lfo.connect(amount).connect(gain.gain);
  const side = ctx.createStereoPanner();
  side.pan.value = pan;
  source.connect(filter).connect(gain).connect(side).connect(target);
  source.start(0, Math.random() * buffer.duration);
  lfo.start();
  return { gain, stop: () => { source.stop(); lfo.stop(); } };
}

/** Crickets: a thin high tone, pulsing quickly. */
function insects(target, { freq, pulse, level, pan, every }) {
  const ctx = context();
  const tone = ctx.createOscillator();
  tone.type = 'triangle';
  tone.frequency.value = freq;
  const pulses = ctx.createGain();
  pulses.gain.value = 0.5;
  const beat = ctx.createOscillator();
  beat.frequency.value = pulse;
  const beatAmount = ctx.createGain();
  beatAmount.gain.value = 0.5;
  beat.connect(beatAmount).connect(pulses.gain);
  const gain = ctx.createGain();
  gain.gain.value = level * 0.5;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 1 / every;
  const amount = ctx.createGain();
  amount.gain.value = level * 0.5;
  lfo.connect(amount).connect(gain.gain);
  const side = ctx.createStereoPanner();
  side.pan.value = pan;
  tone.connect(pulses).connect(gain).connect(side).connect(target);
  [tone, beat, lfo].forEach((o) => o.start());
  return { stop: () => [tone, beat, lfo].forEach((o) => o.stop()) };
}

function chirp(target, from, to, at, length, level, type = 'sine') {
  const ctx = context();
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(level, t + length * 0.25);
  env.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(env).connect(target);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

const between = (a, b) => a + Math.random() * (b - a);
const CALLS = [
  // A clear falling whistle
  (o) => { const f = between(2100, 2700); chirp(o, f, f * 0.72, 0, 0.42, 0.09); chirp(o, f * 0.9, f * 0.66, 0.55, 0.5, 0.07); },
  // A quick trill
  (o) => { const f = between(2800, 3600); const n = 5 + Math.floor(Math.random() * 6); for (let i = 0; i < n; i++) chirp(o, f, f * 1.18, i * 0.085, 0.06, 0.05); },
  // Two rising notes, repeated
  (o) => { const f = between(1500, 2000); for (let i = 0; i < 2; i++) { chirp(o, f, f * 1.1, i * 0.7, 0.16, 0.07); chirp(o, f * 1.3, f * 1.55, i * 0.7 + 0.2, 0.22, 0.08); } },
  // A dove, low and far away
  (o) => { const f = between(430, 520); chirp(o, f, f * 1.12, 0, 0.28, 0.12); chirp(o, f, f * 0.94, 0.42, 0.5, 0.13); chirp(o, f, f * 0.94, 1.05, 0.5, 0.11); },
  // A tree frog
  (o) => { const f = between(950, 1150); for (let i = 0; i < 3; i++) chirp(o, f, f * 1.35, i * 0.24, 0.09, 0.05, 'triangle'); },
  // Drips from a leaf
  (o) => { for (let i = 0; i < 2; i++) chirp(o, between(1300, 1700), between(500, 700), i * between(0.3, 0.5), 0.07, 0.07); },
];

function start() {
  const ctx = context();
  const target = ctx.createGain();
  target.gain.value = 0;
  target.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.5);
  target.connect(bus('ambient'));
  const [a, b, c] = [5.3, 7.1, 6.2].map(noiseBuffer);
  const water = wash(target, a, { type: 'lowpass', freq: 620, level: 0.34, swell: 0.12, every: 9 });
  const parts = [
    water,
    wash(target, b, { type: 'bandpass', freq: 1900, q: 0.6, level: 0.05, swell: 0.35, every: 5.7, pan: 0.15 }),
    wash(target, c, { type: 'bandpass', freq: 900, q: 0.5, level: 0.07, swell: 0.8, every: 17, pan: -0.3 }),
    insects(target, { freq: 4700, pulse: 17, level: 0.012, pan: 0.6, every: 13 }),
    insects(target, { freq: 5600, pulse: 23, level: 0.009, pan: -0.7, every: 19 }),
  ];
  let timer;
  const call = () => {
    if (playing()) {
      const side = ctx.createStereoPanner();
      side.pan.value = between(-0.8, 0.8);
      const distance = ctx.createGain();
      distance.gain.value = between(0.35, 1);
      side.connect(distance).connect(target);
      CALLS[Math.floor(Math.random() * CALLS.length)](side);
      setTimeout(() => distance.disconnect(), 4000);
    }
    timer = setTimeout(call, between(2200, 7000));
  };
  timer = setTimeout(call, 1500);
  return {
    water,
    stop() {
      clearTimeout(timer);
      target.gain.cancelScheduledValues(ctx.currentTime);
      target.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
      setTimeout(() => { parts.forEach((p) => p.stop()); target.disconnect(); }, 900);
    },
  };
}

/** The waterfall is at the entrance, so it fades as the player walks deeper in. */
export function walkDeeper(stop) {
  depth = Math.min(1, stop / 7);
  if (scene) scene.water.gain.gain.setTargetAtTime(0.34 - depth * 0.2, context().currentTime, 1);
}

// Runs only while it can be heard, so switching it off also stops the work.
onChange(() => {
  const wanted = playing() && levelOf('ambient') > 0;
  if (wanted && !scene) { scene = start(); walkDeeper(depth * 7); }
  if (!wanted && scene && context().state === 'running') { scene.stop(); scene = null; }
});
