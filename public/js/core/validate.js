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

/**
 * A small, predictable typo allowance: one slip in 6+ letters, two in 11+.
 * `knownWords` holds every answer in the whole bank. A real answer to some
 * other question ("Austria") is never treated as a typo of this one ("Australia").
 */
function findTypo(key, index, knownWords) {
  const slips = key.length >= 11 ? 2 : key.length >= 6 ? 1 : 0;
  if (!slips || /\d/.test(key) || knownWords.has(key)) return -1;
  let best = slips + 1;
  let found = new Set();
  for (const [candidate, i] of index) {
    if (candidate[0] !== key[0] || candidate.length < 5 || /\d/.test(candidate)) continue;
    const d = distance(key, candidate, slips);
    if (d < best) { best = d; found = new Set([i]); } else if (d === best) found.add(i);
  }
  return best <= slips && found.size === 1 ? [...found][0] : -1;
}

/**
 * @returns {{status:'accepted'|'duplicate'|'invalid'|'empty', index?:number}}
 */
export function checkAnswer(question, text, alreadyFound, knownWords) {
  const key = toKey(text, question.ignore);
  if (!key) return { status: 'empty' };
  const { exact, folded } = compile(question);
  // Exact spelling first, then singular/plural, then small typos.
  const at = exact.get(toKey(text, question.ignore, false))
    ?? folded.get(key)
    ?? (question.spelling === 'strict' ? -1 : findTypo(key, folded, knownWords));
  if (at < 0) return { status: 'invalid' };
  return { status: alreadyFound.includes(at) ? 'duplicate' : 'accepted', index: at };
}
