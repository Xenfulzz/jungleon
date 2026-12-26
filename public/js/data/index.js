import geography from './questions/geography.js';
import objects from './questions/objects.js';
import food from './questions/food.js';
import nature from './questions/nature.js';
import brands from './questions/brands.js';
import sport from './questions/sport.js';
import entertainment from './questions/entertainment.js';
import science from './questions/science.js';
import history from './questions/history.js';
import general from './questions/general.js';
import { GEMS } from './gems.js';
import { RARITY } from './rarity.js';
import { toKey } from '../core/normalize.js';
import { checkAnswer } from '../core/validate.js';

export const SUBJECTS = {
  geography: 'Geography',
  objects: 'Everyday objects',
  food: 'Food & drink',
  nature: 'Nature & animals',
  brands: 'Brands & products',
  sport: 'Sport',
  entertainment: 'Entertainment & culture',
  science: 'Science & technology',
  history: 'History',
  general: 'General knowledge',
};

// Lists are typed in lower case. Names that need their own capitals (iPhone) already have them.
const display = (name) => (name === name.toLowerCase() ? name[0].toUpperCase() + name.slice(1) : name);

/** The questions as written, with hand-set tiers only. */
export const RAW_BANK = [geography, objects, food, nature, brands, sport, entertainment, science, history, general].flat();

/**
 * The questions as played: each answer gets its rarity level, and each question its GEM.
 * All of this is fixed data, so every player sees the same values.
 */
export const BANK = RAW_BANK.map((q) => {
  const digits = RARITY[q.id];
  const levels = digits?.length === q.answers.length ? [...digits].map(Number) : null;
  const gem = GEMS.get(q.id);
  const gemIndex = gem ? checkAnswer(q, gem.answer, [], new Set()).index ?? -1 : -1;
  return {
    ...q,
    gemIndex,
    gemNote: gem?.note ?? '',
    answers: q.answers.map((a, i) => ({ ...a, name: display(a.name), level: levels ? levels[i] : a.tier, gem: i === gemIndex })),
  };
});
export const byId = new Map(BANK.map((q) => [q.id, q]));

// Every answer key in the bank. The typo checker uses it to leave real words alone.
export const KNOWN_WORDS = new Set(
  BANK.flatMap((q) => q.answers.flatMap((a) => [a.name, ...a.aliases].map((n) => toKey(n, q.ignore)))),
);
