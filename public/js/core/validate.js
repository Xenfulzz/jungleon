import { toKey } from './normalize.js';

const compiled = new WeakMap();

function compile(question) {
  let entry = compiled.get(question);
  if (entry) return entry;
  const exact = new Map();
  const folded = new Map();
  question.answers.forEach((answer, i) => {
    for (const name of [answer.name, ...answer.aliases]) {
      exact.set(toKey(name, question.ignore, false), i);
      const key = toKey(name, question.ignore);
      if (!folded.has(key)) folded.set(key, i);
    }
  });
  entry = { exact, folded };
  compiled.set(question, entry);
  return entry;
}

/** Edit distance where swapping two neighbouring letters counts as one slip. */
export function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let older = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], older[j - 2] + 1);
      }
    }
    older = prev;
    prev = row;
  }
  return prev[b.length];
}

// Everyday words that sit close to an answer ("caller" and "cellar"). Someone who types one means it,
// so they never count as a jumble or a spelling trap.
const EVERYDAY = new Set(`angular bling blink board bring browse caller calling caption center centre certain charity chill collation
  colored colors comment conceal content control count counter court creation custom dangerous equally finally given hover infinite
  library literate macro maximum mounted newer numeric partial polling popular populate portion proto reach recorded refer
  relying retain reversed rounded scaling scared separate session setting severe share shared shoulder sleep smarter sponsor
  start storing summary support tearing textual there threaded trail trick trust warned without`.split(/\s+/).map((w) => toKey(w)));

const letters = (word) => [...word].sort().join('');
// What's left once the usual spelling traps are gone: vowels and double letters.
const skeleton = (word) => word.replace(/(.)\1+/g, '$1').replace(/[aeiou]/g, '').replace(/(.)\1+/g, '$1');

/**
 * How many slips it takes to get from what was typed to an answer, or Infinity if it's too far off to be
 * sure what was meant. The first letter always has to be right.
 *   any slip:        one in 6+ letters, two in 11+
 *   jumbled letters: all the right letters, slightly out of order: one swap in 5+, two in 6+ ("guatir")
 *   spelling traps:  vowels and double letters: one missing or extra in 5+ ("gitar"), two slips in 8+ ("brocolli")
 * "ph" and "f" count as the same letter ("elefant").
 */
function slipsBetween(typed, answer, everyday, jumblesOnly) {
  if (typed[0] !== answer[0] || typed.length < 5 || answer.length < 5) return Infinity;
  const slips = distance(typed, answer, 2);
  if (slips > 2) return Infinity;
  const size = typed.length;
  if (!jumblesOnly && slips <= (size >= 11 ? 2 : size >= 6 ? 1 : 0)) return slips;
  if (everyday) return Infinity;
  if (letters(typed) === letters(answer)) return slips === 1 || size >= 6 ? slips : Infinity;
  if (jumblesOnly) return Infinity;
  if (skeleton(typed) !== skeleton(answer)) return Infinity;
  return size >= 8 || (slips === 1 && size !== answer.length) ? slips : Infinity;
}

/**
 * The one answer that was clearly meant, or -1. If two answers are equally close, it doesn't guess.
 * `knownWords` holds every answer in the whole bank. A real answer to some
 * other question ("Austria") is never treated as a typo of this one ("Australia").
 */
function findTypo(key, spelled, { exact, folded }, knownWords) {
  if (/\d/.test(key) || knownWords.has(key)) return -1;
  const everyday = EVERYDAY.has(key);
  const plain = (word) => word.replace(/ph/g, 'f');
  let best = Infinity;
  let found = new Set();
  const compare = (typed, index, jumblesOnly) => {
    for (const [answer, i] of index) {
      if (/\d/.test(answer)) continue;
      const slips = slipsBetween(plain(typed), plain(answer), everyday, jumblesOnly);
      if (slips < best) { best = slips; found = new Set([i]); } else if (slips === best) found.add(i);
    }
  };
  compare(key, folded, false);
  compare(spelled, exact, true); // folding plurals shortens "horse" and "hores" differently
  return best < Infinity && found.size === 1 ? [...found][0] : -1;
}

/**
 * @returns {{status:'accepted'|'duplicate'|'invalid'|'empty', index?:number, fixed?:boolean}} fixed: the spelling was corrected
 */
export function checkAnswer(question, text, alreadyFound, knownWords) {
  const key = toKey(text, question.ignore);
  if (!key) return { status: 'empty' };
  const index = compile(question);
  const spelled = toKey(text, question.ignore, false);
  // Exact spelling first, then singular/plural, then small typos.
  let at = index.exact.get(spelled) ?? index.folded.get(key) ?? -1;
  const fixed = at < 0;
  if (fixed && question.spelling !== 'strict') at = findTypo(key, spelled, index, knownWords);
  if (at < 0) return { status: 'invalid' };
  return { status: alreadyFound.includes(at) ? 'duplicate' : 'accepted', index: at, ...(fixed && { fixed }) };
}
