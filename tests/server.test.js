import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { openDatabase } from '../server/db.js';
import { createApi } from '../server/api.js';
import { cleanName, defaultName, isRude } from '../server/names.js';
import { BANK } from '../public/js/data/index.js';
import { questionsForDay } from '../public/js/core/daily.js';
import { TOTAL_MS } from '../public/js/core/clock.js';

const START = Date.parse('2026-12-28T10:00:00Z');
const DAY = 3;
function setup() {
  let time = START;
  const db = openDatabase(':memory:');
  const api = createApi(db, { now: () => time });
  return { db, post: (path, body) => api['POST /api/' + path]({ body }), board: (player) => api['GET /api/leaderboard']({ query: new URLSearchParams({ day: DAY, ...(player && { player }) }) }), wait: (ms) => { time += ms; } };
}
const who = (n) => ({ playerId: `player-number-${n}-abcdef`, secret: `secret-number-${n}-abcdef` });
const questions = questionsForDay(BANK, DAY);
const answers = (n) => questions.map((q) => q.answers.slice(0, n).map((a) => a.name));
const fails = (fn, status) => assert.throws(fn, (e) => e.status === status);

test('the server marks the answers itself and ranks real players only', () => {
  const s = setup();
  assert.equal(s.board().players, 0);
  s.post('start', { ...who(1), day: DAY, name: 'Fern' });
  s.post('start', { ...who(2), day: DAY, name: 'Moss' });
  s.wait(TOTAL_MS);
  s.post('finish', { ...who(1), day: DAY, rounds: answers(1), score: 999999 });
  const board = s.post('finish', { ...who(2), day: DAY, rounds: answers(3) });
  assert.equal(board.players, 2);
  assert.equal(board.you.rank, 1);
  assert.equal(board.top[1].name, 'Fern');
  assert.ok(board.top[1].score < 10_000);
});

test('one attempt per day, and it can’t be improved afterwards', () => {
  const s = setup();
  s.post('start', { ...who(1), day: DAY, name: 'Fern' });
  s.wait(TOTAL_MS);
  const first = s.post('finish', { ...who(1), day: DAY, rounds: answers(1) }).you.score;
  assert.equal(s.post('start', { ...who(1), day: DAY }).finished, true);
  assert.equal(s.post('finish', { ...who(1), day: DAY, rounds: answers(10) }).you.score, first);
});

test('only players with a name are on the leaderboard, and joining later keeps the score', () => {
  const s = setup();
  for (const n of [1, 2]) s.post('start', { ...who(n), day: DAY, ...(n === 2 && { name: 'Moss' }) });
  s.wait(TOTAL_MS);
  assert.equal(s.post('finish', { ...who(1), day: DAY, rounds: answers(3) }).you, null);
  s.post('finish', { ...who(2), day: DAY, rounds: answers(1) });
  assert.deepEqual([s.board().players, s.board(who(2).playerId).you.rank], [1, 1]);
  s.post('name', { ...who(1), name: 'Fern' });
  assert.deepEqual(s.board(who(1).playerId).top.map((r) => [r.rank, r.name, r.you]), [[1, 'Fern', true], [2, 'Moss', false]]);
});

test('impossible timings and bad requests are turned away', () => {
  const s = setup();
  fails(() => s.post('start', { ...who(1), day: DAY + 1 }), 409);
  fails(() => s.post('finish', { ...who(1), day: DAY, rounds: answers(1) }), 404);
  s.post('start', { ...who(1), day: DAY });
  s.wait(20_000);
  fails(() => s.post('finish', { ...who(1), day: DAY, rounds: answers(1) }), 409);
  s.wait(TOTAL_MS);
  fails(() => s.post('finish', { ...who(1), secret: 'someone-elses-secret', day: DAY, rounds: answers(1) }), 403);
  fails(() => s.post('finish', { ...who(1), day: DAY, rounds: [[]] }), 400);
  fails(() => s.post('finish', { ...who(1), day: DAY, rounds: Array(7).fill([{}]) }), 400);
  s.wait(3 * 86_400_000);
  fails(() => s.post('finish', { ...who(1), day: DAY, rounds: answers(1) }), 409);
});

test('missing answers are saved once and counted', () => {
  const s = setup();
  const questionId = questions[0].id;
  assert.equal(s.post('report', { questionId, answer: questions[0].answers[0].name }).status, 'already-accepted');
  assert.equal(s.post('report', { questionId, answer: 'Zzyzx thing' }).status, 'saved');
  s.post('report', { questionId, answer: ' zzyzx THING ' });
  assert.equal(s.db.prepare('SELECT count FROM reports').get().count, 2);
  fails(() => s.post('report', { questionId: 'nope', answer: 'x' }), 400);
});

test('names are tidied', () => {
  assert.equal(cleanName('  <b>Moss</b>  '), 'bMossb');
  assert.equal(cleanName('a'.repeat(40)).length, 16);
  const s = setup();
  s.post('start', { ...who(1), day: DAY });
  fails(() => s.post('name', { ...who(1), name: '!' }), 400);
  assert.equal(s.post('name', { ...who(1), name: 'Río ' }).name, 'Río');
});

test('players can take their time reading answers between rounds', () => {
  const s = setup();
  s.post('start', { ...who(1), day: DAY, name: 'Fern' });
  s.wait(TOTAL_MS + 3 * 3_600_000);
  assert.equal(s.post('finish', { ...who(1), day: DAY, rounds: answers(2) }).you.rank, 1);
});

test('rude names are caught, including disguised ones', () => {
  const rude = ['fuck', 'FUCK you', 'fuuuuck', 'f u c k', 'f.u.c.k', 'fu ck', 'fUcK', 'f*ck', 'fück', 'fuсk' /* Cyrillic c */, 'xXfuckXx', 'mofucker',
    'sh1t', 'sh!t', '5h1t', 'sh it', 'bullshit', 'sh*t', 'a$$', 'a55', 'a55hole', 'big ass', 'BigDick99', 'bigdick', 'd1ck', 'd.i.c.k', 'dicks', 'dickface',
    'n1gg3r', 'N I G G E R', 'n*gger', 'f4g', 's1ut', 'B1tch', 'c0ck', 'cock_69', 'w4nker', 'Hitler', 'H1tler88', 'nazi', 'pedo', 'rapist', 'KKK', 'xx1488xx', 'kys', 'p0rn'];
  assert.deepEqual(rude.filter((n) => !isRude(n)), []);
});

test('innocent names are left alone', () => {
  const fine = ['Moss', 'Fern', 'Scunthorpe', 'Classy', 'Cassie', 'Bass Player', 'Grass', 'Hancock', 'Peacock', 'Cocktail', 'Dickens', 'Dickson', 'Titan', 'Titus',
    'Swanky', 'Saltwater', 'Shiitake', 'Therapist', 'Torpedo', 'Spicy', 'Raccoon', 'Tycoon', 'Pakistan', 'Nigeria', 'Niger', 'Niggle', 'Snigger', 'Essex', 'Sussex',
    'Grape', 'Drapes', 'Analyst', 'Ana L', 'Dan Al', 'Janus', 'Uranus', 'Heraclitus', 'Cucumber', 'Document', 'Nazir', 'Nazia', 'Fukuoka', 'Homer', 'Wish It', 'Mass Hit',
    'Who Really', 'Rabbit Chase', 'Player 455', 'Moss 69', 'Fern 1988', 'Team A 55', 'Gay Pride', 'Lesbian', 'Queer Moss', 'Isis', 'Arsenal', 'Parsley', 'Prickly', 'Mississippi',
    'Fagan', 'Leaf 5318', 'Río', '小林', 'Дмитрий', 'Οδυσσέας', 'Explorer 7C2E', 'Tengger', 'Physiotherapist', 'Blue Tit', 'Great Tits', 'Pussy Cat', 'Octopussy'];
  assert.deepEqual(fine.filter(isRude), []);
});

test('the leaderboard never shows a rude name', () => {
  const s = setup();
  fails(() => s.post('name', { ...who(1), name: 'sh1t' }), 400); // told straight away, even before their first game
  s.post('start', { ...who(1), day: DAY, name: 'f*ck' });
  fails(() => s.post('name', { ...who(1), name: 'f u c k' }), 400);
  s.wait(TOTAL_MS);
  s.post('finish', { ...who(1), day: DAY, rounds: answers(1) });
  assert.equal(s.board().players, 0); // refused, so there's no name to show
  s.db.prepare('UPDATE players SET name = ?, name_key = ?').run('bitch', 'bitch'); // saved before the filter existed
  assert.match(s.board().top[0].name, /^Explorer /);
  assert.match(s.board(who(1).playerId).you.name, /^Explorer /);
  assert.equal(s.post('name', { ...who(1), name: 'Moss' }).name, 'Moss');
  assert.equal(s.board().top[0].name, 'Moss');
});

test('two players can’t have the same name', () => {
  const s = setup();
  for (const n of [1, 2, 3]) s.post('start', { ...who(n), day: DAY });
  s.post('name', { ...who(1), name: 'Fern' });
  for (const name of ['Fern', 'FERN', 'F.e r-n', 'Férn', 'Fеrn']) fails(() => s.post('name', { ...who(2), name }), 409); // the last has a Cyrillic letter
  fails(() => s.post('name', { ...who(9), name: 'fern' }), 409); // hasn't played yet
  fails(() => s.post('name', { ...who(2), name: defaultName(who(3).playerId) }), 409);
  assert.equal(s.post('name', { ...who(1), name: 'FERN' }).name, 'FERN'); // your own name is still yours
  assert.equal(s.post('start', { ...who(4), day: DAY, name: 'fern' }).nameTaken, true); // picked while offline
  s.post('name', { ...who(1), name: 'Moss' });
  assert.equal(s.post('name', { ...who(2), name: 'Fern' }).name, 'Fern'); // free again
});

test('older saved games keep their players when names become unique', () => {
  const folder = mkdtempSync(join(tmpdir(), 'jungleon-'));
  const file = join(folder, 'game.db');
  const old = new DatabaseSync(file);
  old.exec("CREATE TABLE players (id TEXT PRIMARY KEY, secret_hash TEXT NOT NULL, name TEXT NOT NULL, created_at INTEGER NOT NULL); INSERT INTO players VALUES ('b', '', 'fern', 2), ('a', '', 'Fern', 1), ('c', '', 'Moss', 3)");
  old.close();
  openDatabase(file).close();
  const db = openDatabase(file); // opening it again is harmless
  assert.deepEqual(db.prepare('SELECT name FROM players ORDER BY id').all().map((p) => p.name), ['Fern', defaultName('b'), 'Moss']);
  db.close();
  rmSync(folder, { recursive: true });
});
