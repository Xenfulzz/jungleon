import { GAME, RULES } from '../config.js';

const DAY = 86_400_000;
const LAUNCH = Date.parse(GAME.launchDate + 'T00:00:00Z');

/** Challenge number for a moment in time. Days roll over at midnight UTC. */
export const dayNumber = (now = Date.now()) => Math.max(1, Math.floor((now - LAUNCH) / DAY) + 1);
export const dayDate = (day) => new Date(LAUNCH + (day - 1) * DAY);
export const dayId = (day) => 'daily-' + dayDate(day).toISOString().slice(0, 10);
export const msToNextDay = (now = Date.now()) => DAY - (now % DAY);

// Small seeded random generator (mulberry32): same seed, same sequence, on every device.
export function seededRandom(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Seven questions from seven different subjects, in the usual mix of difficulties.
 * Tries each pool in turn, and returns null if none of them can fill a set.
 */
export function pickSet(random, ...pools) {
  const levels = shuffle(Object.entries(RULES.mix).flatMap(([l, n]) => Array(n).fill(l)), random);
  for (const pool of pools) {
    const picks = [];
    const subjects = new Set();
    const place = (slot) => {
      if (slot === levels.length) return true;
      const options = shuffle(pool.filter((q) => q.level === levels[slot] && !subjects.has(q.subject)), random);
      for (const q of options) {
        picks[slot] = q;
        subjects.add(q.subject);
        if (place(slot + 1)) return true;
        subjects.delete(q.subject);
      }
      return false;
    };
    if (!place(0)) continue;
    // Open with an easy one so everyone gets off to a good start.
    const easy = picks.findIndex((q) => q.level === 'E');
    if (easy > 0) [picks[0], picks[easy]] = [picks[easy], picks[0]];
    return picks;
  }
  return null;
}

function pickDay(bank, day, lastUsed) {
  const rested = bank.filter((q) => !lastUsed.has(q.id) || day - lastUsed.get(q.id) > RULES.noRepeatDays);
  return pickSet(seededRandom(`${GAME.launchDate}:${day}`), rested, bank);
}

const cache = new WeakMap();

/** The seven questions for a day. Walks forward from day 1 so recent prompts are never repeated. */
export function questionsForDay(bank, day) {
  let state = cache.get(bank);
  if (!state) cache.set(bank, (state = { days: [], lastUsed: new Map() }));
  while (state.days.length < day) {
    const next = state.days.length + 1;
    const picks = pickDay(bank, next, state.lastUsed);
    if (!picks) throw new Error(`Question bank can't fill challenge #${next}`);
    picks.forEach((q) => state.lastUsed.set(q.id, next));
    state.days.push(picks);
  }
  return state.days[day - 1];
}
