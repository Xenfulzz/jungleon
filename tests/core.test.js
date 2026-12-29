import test from 'node:test';
import assert from 'node:assert/strict';
import { RULES } from '../public/js/config.js';
import { makeQuestion } from '../public/js/data/parse.js';
import { BANK, RAW_BANK, KNOWN_WORDS, SUBJECTS, byId } from '../public/js/data/index.js';
import { RARITY } from '../public/js/data/rarity.js';
import { GEMS } from '../public/js/data/gems.js';
import { questionsForDay, dayNumber, dayId, msToNextDay } from '../public/js/core/daily.js';
import { checkAnswer } from '../public/js/core/validate.js';
import { applyEntry, scoreRound, summarise } from '../public/js/core/scoring.js';
import { roundAt, ROUND_MS, TOTAL_MS } from '../public/js/core/clock.js';
import { currentStreak, longestStreak } from '../public/js/core/streak.js';
import { gameRating, rankFor, skillFrom } from '../public/js/core/rating.js';

const check = (id, text, found = []) => {
  const q = byId.get(id);
  const r = checkAnswer(q, text, found, KNOWN_WORDS);
  return r.status === 'accepted' || r.status === 'duplicate' ? q.answers[r.index].name.toLowerCase() : r.status;
};

test('question bank is complete and well formed', () => {
  assert.ok(BANK.length >= 300);
  assert.equal(new Set(BANK.map((q) => q.id)).size, BANK.length);
  for (const q of BANK) {
    assert.ok(q.prompt && SUBJECTS[q.subject] && 'EMH'.includes(q.level), q.id);
    assert.ok(q.ref && /^\d{4}(-\d\d)?$/.test(q.asOf), `${q.id} needs a source and date`);
    assert.ok(q.answers.length >= 6, `${q.id} has only ${q.answers.length} answers`);
  }
  for (const s of Object.keys(SUBJECTS)) assert.ok(BANK.some((q) => q.subject === s), s);
});

test('every question has rarity values in step with its list, and one valid GEM', () => {
  for (const q of BANK) {
    assert.equal(RARITY[q.id]?.length, q.answers.length, `${q.id}: run "npm run rarity" after changing a list`);
    assert.equal(q.answers.filter((a) => a.gem).length, 1, `${q.id} gem`);
    assert.ok(q.gemNote, q.id);
  }
  assert.equal(GEMS.size, RAW_BANK.length);
});

test('every answer and alias is accepted as itself', () => {
  for (const q of BANK) q.answers.forEach((a, i) => {
    for (const name of [a.name, ...a.aliases]) assert.equal(checkAnswer(q, name, [], KNOWN_WORDS).index, i, `${q.id}: ${name}`);
  });
});

test('days are repeatable, balanced and don’t repeat prompts for 24 days', () => {
  const copy = [...BANK];
  const last = new Map();
  for (let day = 1; day <= 730; day++) {
    const picks = questionsForDay(BANK, day);
    if (day <= 60) assert.deepEqual(questionsForDay(copy, day).map((q) => q.id), picks.map((q) => q.id));
    assert.equal(picks.length, RULES.rounds);
    assert.equal(new Set(picks.map((q) => q.subject)).size, 7);
    assert.equal(picks[0].level, 'E');
    for (const [level, n] of Object.entries(RULES.mix)) assert.equal(picks.filter((q) => q.level === level).length, n);
    for (const q of picks) {
      if (last.has(q.id)) assert.ok(day - last.get(q.id) > RULES.noRepeatDays, `${q.id} on day ${day}`);
      last.set(q.id, day);
    }
  }
});

test('days change at midnight UTC', () => {
  const launch = Date.parse('2026-12-26T00:00:00Z');
  assert.equal(dayNumber(launch), 1);
  assert.equal(dayNumber(launch + 86_399_999), 1);
  assert.equal(dayNumber(launch + 86_400_000), 2);
  assert.equal(dayId(2), 'daily-2026-12-27');
  assert.equal(msToNextDay(launch + 86_399_000), 1000);
});

test('matching is forgiving but not careless', () => {
  assert.equal(check('geo-landlocked-africa', '  LESOTHO '), 'lesotho');
  const countries = BANK.find((q) => q.answers.some((a) => a.name === 'Australia') && q.answers.some((a) => a.name === 'Austria'))
    ?? BANK.find((q) => q.answers.some((a) => a.name === 'Australia'));
  assert.ok(countries);
  const languages = byId.get('sci-programming');
  assert.notEqual(checkAnswer(languages, 'C', [], KNOWN_WORDS).index, checkAnswer(languages, 'C++', [], KNOWN_WORDS).index);
  assert.notEqual(checkAnswer(languages, 'C++', [], KNOWN_WORDS).index, checkAnswer(languages, 'C#', [], KNOWN_WORDS).index);
  assert.equal(check('gen-currencies', 'US dollar'), 'dollar');
  assert.equal(check('gen-currencies', 'Indian rupees'), 'rupee');
  assert.equal(check('gen-currencies', 'swiss francs'), 'franc');
  assert.equal(check('his-uk-pms', 'andy burnham'), 'andy burnham');
  assert.equal(check('gen-currencies', ''), 'empty');
  assert.equal(check('gen-currencies', 'banana'), 'invalid');
});

test('clear typos are fixed, unclear ones are not', () => {
  const q = makeQuestion({ id: 't', subject: 'objects', level: 'E', prompt: 'Test', answers: ['guitar', 'piano', 'horse', 'elephant', 'broccoli', 'snow', 'cellar', 'hoover', 'crate', 'crater', 'australia']
    .map((name) => ({ name, aliases: [], tier: 0 })) });
  const typed = (text) => { const r = checkAnswer(q, text, [], new Set(['austria'])); return r.index === undefined ? r.status : q.answers[r.index].name; };
  for (const [text, meant] of Object.entries({ guatir: 'guitar', gitar: 'guitar', paino: 'piano', hores: 'horse', elefant: 'elephant', brocolli: 'broccoli', austrailia: 'australia' })) assert.equal(typed(text), meant, text);
  for (const text of ['sltow', 'snwo', 'slow', 'uitar', 'guard', 'caller', 'hover', 'austria', 'gtr', 'house']) assert.equal(typed(text), 'invalid', text);
  assert.equal(checkAnswer(q, 'guatir', [], new Set()).fixed, true);
  assert.equal(checkAnswer(q, 'Guitars', [], new Set()).fixed, undefined);
});

test('an alias can’t score twice', () => {
  const q = byId.get('gen-currencies');
  const round = scoreRound(q, ['dollar', 'US dollars', 'DOLLAR', 'nonsense'], KNOWN_WORDS);
  assert.equal(round.found.length, 1);
  assert.equal(round.submitted, 4);
  assert.equal(applyEntry(round, q, 'dollars', KNOWN_WORDS).status, 'duplicate');
});

test('scores add up, and GEMs are worth 500', () => {
  const q = byId.get('gen-currencies');
  assert.equal(scoreRound(q, [q.answers[q.gemIndex].name], KNOWN_WORDS).score, 500);
  const total = summarise([scoreRound(q, ['dollar', 'x'], KNOWN_WORDS), scoreRound(q, [], KNOWN_WORDS)]);
  assert.deepEqual([total.correct, total.submitted, total.accuracy, total.best, total.worst], [1, 2, 50, 0, 1]);
});

test('a round runs once, and can’t be paused', () => {
  assert.deepEqual(roundAt(0), { phase: 'intro', left: RULES.introMs });
  assert.deepEqual(roundAt(RULES.introMs), { phase: 'play', left: RULES.roundMs });
  assert.equal(roundAt(ROUND_MS - 1).phase, 'play');
  assert.equal(roundAt(ROUND_MS).phase, 'over');
  assert.equal(TOTAL_MS, ROUND_MS * 7);
});

test('streaks survive until a day is missed', () => {
  assert.equal(currentStreak([1, 2, 3], 3), 3);
  assert.equal(currentStreak([1, 2, 3], 4), 3);
  assert.equal(currentStreak([1, 2, 3], 5), 0);
  assert.equal(currentStreak([1, 3], 3), 1);
  assert.equal(currentStreak([], 1), 0);
});

test('the longest streak is found anywhere in the past', () => {
  assert.equal(longestStreak([1, 2, 3, 7, 8, 12]), 3);
  assert.equal(longestStreak([5]), 1);
  assert.equal(longestStreak([]), 0);
});

const set = (counts, points = 100, gems = 0) => counts.map((n, i) => {
  const found = Array.from({ length: n }, () => ({ points }));
  if (i < gems) found.push({ points: 500, gem: true });
  return { found, score: found.reduce((sum, a) => sum + a.points, 0) };
});
const seven = (n) => Array(7).fill(n);

test('the rating rewards points, rarity, GEMs and consistency', () => {
  const plain = gameRating(set(seven(6)));
  assert.equal(gameRating(set(seven(0))), 0);
  assert.ok(gameRating(set(seven(9))) > plain, 'more answers');
  assert.ok(gameRating(set(seven(6), 200)) > plain, 'rarer answers');
  assert.ok(gameRating(set(seven(6), 100, 2)) > plain, 'GEMs');
  assert.ok(gameRating(set([42, 0, 0, 0, 0, 0, 0])) < plain, 'one great round isn’t enough');
  assert.ok(gameRating(set(seven(60), 300, 7)) <= 1000);
});

test('playing a lot doesn’t raise a rank, and early ratings are held back', () => {
  const typical = gameRating(set(seven(5), 110));
  assert.equal(skillFrom(Array(10).fill(typical)), skillFrom(Array(500).fill(typical)));
  assert.ok(skillFrom([900]) < skillFrom(Array(5).fill(900)));
  assert.ok(rankFor(skillFrom(Array(500).fill(typical))).index <= 2);
  assert.equal(rankFor(skillFrom(Array(5).fill(gameRating(set(seven(13), 180, 4))))).name, 'Jungle King');
  assert.equal(rankFor(0).name, 'Sleepy Sloth');
  assert.equal(rankFor(1000).next, null);
});

test('every file the page asks for up front exists', async () => {
  const { existsSync, readFileSync } = await import('node:fs');
  const page = readFileSync('public/index.html', 'utf8');
  const files = [...page.matchAll(/(?:href|src|srcset)="([^"#]+)"/g)].map((m) => m[1]);
  assert.ok(files.length > 15);
  for (const file of files) assert.ok(existsSync('public/' + file), file);
});
