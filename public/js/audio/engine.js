// The mixer. Three separate volumes feed one output:
//
//   ambient   \
//   ui         >  compressor  >  speakers
//   game      /
//
// Browsers refuse to play sound until the player clicks, taps or presses a key. So nothing
// is created before that, and status() says honestly whether sound can be heard yet.
import { store } from '../store.js';

const LOUDEST = { ambient: 1, ui: 0.8, game: 1.05 };
const listeners = new Set();
let ctx = null;
let out;
const buses = {};

const settings = () => store.get().settings;
export const bus = (name) => buses[name];
export const context = () => ctx;
export const playing = () => ctx?.state === 'running';

/** 'muted', 'waiting' (the browser is holding sound back) or 'on'. */
export function status() {
  if (settings().muted) return 'muted';
  return playing() ? 'on' : 'waiting';
}

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const changed = () => listeners.forEach((fn) => fn());

/** How loud a channel should be right now. Each depends only on its own slider, plus mute. */
export function levelOf(name) {
  const s = settings();
  if (s.muted || (name === 'ambient' && !s.ambientOn)) return 0;
  return s[name] ** 1.6 * LOUDEST[name]; // curved, because ears don't hear volume in a straight line
}

export function applyLevels() {
  if (ctx) for (const name of Object.keys(buses)) buses[name].gain.setTargetAtTime(levelOf(name), ctx.currentTime, 0.04);
  changed();
}

function create() {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  if (!Context) return;
  ctx = new Context();
  out = ctx.createDynamicsCompressor();
  out.threshold.value = -14;
  out.ratio.value = 4;
  out.connect(ctx.destination);
  for (const name of Object.keys(LOUDEST)) {
    buses[name] = ctx.createGain();
    buses[name].gain.value = levelOf(name);
    buses[name].connect(out);
  }
  ctx.addEventListener('statechange', changed);
}

/** Called from real clicks, taps and key presses until the browser lets sound through. */
export function unlock() {
  if (settings().muted) return;
  if (!ctx) create();
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
}

const gestures = ['pointerdown', 'pointerup', 'keydown', 'click'];
gestures.forEach((type) => window.addEventListener(type, () => { if (!playing()) unlock(); }, { capture: true, passive: true }));

// Go quiet when the tab isn't being looked at, and save the battery.
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend(); else if (!settings().muted) ctx.resume().catch(() => {});
});
