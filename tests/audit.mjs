// Prints a health report for the question bank: node tests/audit.mjs
import { BANK, SUBJECTS } from '../public/js/data/index.js';
import { toKey } from '../public/js/core/normalize.js';
const total = { E: 0, M: 0, H: 0 };
let answers = 0;
for (const s in SUBJECTS) {
  const c = { E: 0, M: 0, H: 0 };
  for (const q of BANK) if (q.subject === s) { c[q.level]++; total[q.level]++; answers += q.answers.length; }
  console.log(s.padEnd(14), JSON.stringify(c));
}
console.log(BANK.length, 'questions', JSON.stringify(total), answers, 'answers');
let clashes = 0;
for (const q of BANK) {
  const seen = new Map();
  for (const a of q.answers) for (const n of [a.name, ...a.aliases]) {
    const k = toKey(n, q.ignore, false);
    if (!k || (seen.has(k) && seen.get(k) !== a)) { clashes++; console.log(`${q.id}: ${n} ~ ${seen.get(k)?.name}`); } else seen.set(k, a);
  }
}
console.log(clashes, 'clashes');
