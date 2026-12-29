// Short sounds. `ui` is for buttons and menus, `game` is for what happens in a round.
// They run through separate volumes, and neither depends on the ambience being on.
import { bus, context, levelOf } from './engine.js';

function note(name, freq, { at = 0, length = 0.16, type = 'triangle', level = 0.3, slide = 1 } = {}) {
  const ctx = context();
  if (!ctx || !levelOf(name)) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide !== 1) osc.frequency.exponentialRampToValueAtTime(freq * slide, t + length);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(level, t + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(env).connect(bus(name));
  osc.start(t);
  osc.stop(t + length + 0.02);
}
const tune = (name, freqs, gap, options) => freqs.forEach((f, i) => note(name, f, { at: i * gap, ...options }));

export const ui = {
  hover: () => note('ui', 620, { length: 0.04, type: 'sine', level: 0.09 }),
  click: () => { note('ui', 420, { length: 0.07, slide: 0.7 }); note('ui', 840, { length: 0.05, type: 'sine', level: 0.14 }); },
  submit: () => note('ui', 520, { length: 0.05, slide: 1.2, level: 0.16 }),
  next: () => tune('ui', [392, 587], 0.07, { length: 0.16 }),
  back: () => tune('ui', [494, 370], 0.06, { length: 0.12, level: 0.24 }),
  start: () => tune('ui', [294, 392, 494, 587], 0.075, { length: 0.26, level: 0.28 }),
};

const RISE = [[523, 784], [587, 880], [659, 988, 1175], [784, 1047, 1319]];
export const game = {
  round: () => tune('game', [392, 494, 587], 0.1, { length: 0.3, level: 0.2 }),
  /** Rarer answers climb higher and ring longer. */
  accepted: (level) => tune('game', RISE[level], 0.07, { length: 0.16 + level * 0.06, level: 0.24 }),
  gem: () => {
    tune('game', [784, 988, 1175, 1568, 1976], 0.075, { length: 0.5, type: 'sine', level: 0.26 });
    tune('game', [2349, 2637, 3136], 0.09, { at: 0.4, length: 0.5, type: 'sine', level: 0.07 });
  },
  rankUp: () => {
    tune('game', [392, 523, 659, 784], 0.11, { length: 0.3, level: 0.24 });
    tune('game', [523, 659, 784, 1047], 0, { at: 0.5, length: 1.2, type: 'sine', level: 0.12 });
  },
  duplicate: () => tune('game', [330, 330], 0.09, { length: 0.07, level: 0.14 }),
  wrong: () => note('game', 196, { length: 0.12, level: 0.16, slide: 0.82 }),
  tick: () => note('game', 880, { length: 0.05, type: 'square', level: 0.05 }),
  timeUp: () => tune('game', [587, 494, 392], 0.13, { length: 0.34, level: 0.22 }),
  count: (step) => note('game', 440 * 2 ** (step / 7), { length: 0.12, level: 0.16 }),
  complete: () => {
    tune('game', [392, 494, 587, 784, 988, 1175], 0.12, { length: 0.6, level: 0.22 });
    tune('game', [196, 247, 294], 0, { length: 1.6, type: 'sine', level: 0.14 });
  },
};

// Every button, link and switch gets a sound from here, so none can be forgotten.
// data-sound picks a different one; data-sound="none" keeps it silent.
const TARGETS = 'button, a[href], summary, input[type="checkbox"]';
document.addEventListener('click', (e) => {
  const target = e.target.closest?.(TARGETS);
  if (target) ui[target.dataset.sound ?? 'click']?.();
}, true);
document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse') return;
  const target = e.target.closest?.(TARGETS);
  if (target && !target.contains(e.relatedTarget) && target.dataset.sound !== 'none') ui.hover();
}, true);
