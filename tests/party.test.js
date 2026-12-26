import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../server/db.js';
import { createApi } from '../server/api.js';
import { ADJECTIVES, ANIMALS, PARTY } from '../server/party.js';
import { cleanName, isRude } from '../server/names.js';
import { RULES } from '../public/js/config.js';
import { ROUND_MS } from '../public/js/core/clock.js';
import { CHARACTERS, COLOURS, cleanAvatar, isUnlocked } from '../public/js/core/avatars.js';
import { dayNumber, questionsForDay } from '../public/js/core/daily.js';
import { BANK, byId } from '../public/js/data/index.js';

const START = Date.parse('2026-12-28T10:00:00Z');
function setup() {
  let time = START;
  const api = createApi(openDatabase(':memory:'), { now: () => time });
  const post = (path, body) => api['POST /api/' + path]({ body });
  const party = (path, n, body = {}) => post('party/' + path, { ...who(n), ...body });
  const list = () => api['GET /api/party/list']({}).parties;
  /** Time passes while everyone's page stays open. */
  const wait = (ms, code, people = []) => { for (let left = ms; left > 0; left -= 5000) { time += Math.min(5000, left); for (const n of people) party('poll', n, { code }); } };
  return { post, party, list, wait };
}
const who = (n) => ({ playerId: `player-number-${n}-abcdef`, secret: `secret-number-${n}-abcdef` });
const fails = (fn, status) => assert.throws(fn, (e) => e.status === status);
const answersFor = (id, n) => byId.get(id).answers.slice(0, n).map((a) => a.name);

test('people join with a code, and everyone gets a different name', () => {
  const s = setup();
  const { code, members } = s.party('create', 1);
  assert.match(code, /^[A-Z]{5}$/);
  assert.ok(members[0].name.includes(' '));
  for (let n = 2; n <= PARTY.players; n++) s.party('join', n, { code: code.toLowerCase() });
  const all = s.party('poll', 1, { code }).members;
  assert.equal(new Set(all.map((m) => m.name)).size, PARTY.players);
  fails(() => s.party('join', 20, { code }), 409); // full
  fails(() => s.party('join', 20, { code: 'NOPEE' }), 404);
  assert.equal(s.party('join', 3, { code }).members.length, PARTY.players); // a refresh isn't a second player
});

test('names and characters can be changed, but not to someone else’s', () => {
  const s = setup();
  s.post('start', { ...who(9), day: dayNumber(START), name: 'Moss' }); // owns "Moss" on the leaderboard
  const { code } = s.party('create', 1, { name: 'Fern' });
  const joined = s.party('join', 2, { code, name: 'FERN' });
  assert.notEqual(joined.members[1].name.toLowerCase(), 'fern');
  fails(() => s.party('me', 2, { code, name: 'fern' }), 409);
  fails(() => s.party('me', 2, { code, name: 'sh1t' }), 409);
  fails(() => s.party('me', 2, { code, name: 'Moss' }), 409);
  fails(() => s.party('me', 2, { code, name: 'moss', playerId: who(9).playerId }), 409); // claiming to be them doesn't work
  assert.equal(s.party('me', 2, { code, name: 'Vine', avatar: 'frog.golden' }).members[1].name, 'Vine');
  assert.equal(s.party('poll', 1, { code }).members[1].avatar, 'frog.golden');
  assert.equal(s.party('me', 2, { code, avatar: '<script>' }).members[1].avatar, 'monkey.natural');
  assert.equal(s.party('join', 9, { code, name: 'Moss' }).members[2].name, 'Moss');
});

test('only the host can kick, start or hide the party, and kicked players stay out', () => {
  const s = setup();
  const { code } = s.party('create', 1);
  const two = s.party('join', 2, { code }).you;
  for (const path of ['kick', 'start', 'open', 'next']) fails(() => s.party(path, 2, { code, member: 1 }), 403);
  s.party('kick', 1, { code, member: two });
  fails(() => s.party('poll', 2, { code }), 403);
  fails(() => s.party('join', 2, { code }), 403);
  fails(() => s.party('kick', 1, { code, member: 1 }), 404); // not yourself
  fails(() => s.party('start', 1, { code }), 409); // nobody to play with
  fails(() => s.party('poll', 3, { code }), 410);
});

test('the list shows the fullest party with room first, then full ones, and never hidden ones', () => {
  const s = setup();
  const codes = [1, 11, 21, 31].map((n) => s.party('create', n).code);
  s.party('join', 12, { code: codes[1] });
  for (let i = 1; i < PARTY.players; i++) s.party('join', 21 + i, { code: codes[2] });
  s.party('open', 31, { code: codes[3], open: false });
  assert.deepEqual(s.list().map((p) => p.code), [codes[1], codes[0], codes[2]]);
  s.party('join', 1, { code: codes[1] }); // moving to another party leaves the old one, which then closes
  assert.deepEqual(s.list().map((p) => [p.code, p.players]), [[codes[1], 3], [codes[2], PARTY.players]]);
});

test('a whole game: same categories, server marking, and a winner', () => {
  const s = setup();
  const { code } = s.party('create', 1);
  s.party('join', 2, { code });
  let v = s.party('start', 1, { code });
  const daily = new Set(Array.from({ length: 8 }, (_, i) => questionsForDay(BANK, dayNumber(START) + i)).flat().map((q) => q.id));
  const seen = [];
  for (let i = 0; i < RULES.rounds; i++) {
    assert.equal(v.index, i);
    assert.equal(s.party('poll', 2, { code }).question, v.question);
    seen.push(v.question);
    const send = (n, count, extra = {}) => s.party('poll', n, { code, answers: { game: 1, index: i, entries: answersFor(v.question, count), ...extra } });
    assert.equal(send(1, 2).members[0].found, 0); // too early: the category card is still up
    s.wait(5000, code, [1, 2]);
    assert.equal(send(1, 2).members[0].found, 2);
    assert.equal(send(1, 2).members[0].found, 2); // sent twice, counted once
    assert.equal(send(2, 1).members[1].found, 1);
    assert.equal(send(2, 5, { index: i + 1 }).members[1].found, 1); // the wrong round
    assert.equal(s.party('next', 1, { code, index: i }).index, i); // not while people are playing
    s.wait(ROUND_MS - 2000, code, [1, 2]);
    assert.equal(send(2, 5).members[1].found, 1); // too late
    if (i % 2) v = s.party('next', 1, { code, index: i });
    else { s.wait(PARTY.reviewMs - 3000, code, [1, 2]); v = s.party('poll', 1, { code }); }
  }
  assert.equal(new Set(seen).size, RULES.rounds);
  assert.ok(seen.every((id) => !daily.has(id)));
  assert.equal(v.state, 'done');
  assert.ok(v.members[0].score > v.members[1].score);
  assert.deepEqual(v.members.map((m) => m.wins), [1, 0]);
  assert.equal(s.party('start', 1, { code }).members[0].score, 0); // play again
});

test('joining halfway means waiting for the next game', () => {
  const s = setup();
  const { code } = s.party('create', 1);
  s.party('join', 2, { code });
  s.party('start', 1, { code });
  const late = s.party('join', 3, { code });
  assert.equal(late.members[2].waiting, true);
  s.wait(5000, code, [1, 2, 3]);
  assert.equal(s.party('poll', 3, { code, answers: { game: 1, index: 0, entries: answersFor(late.question, 3) } }).members[2].score, 0);
});

test('people who vanish are dropped, the host’s job is passed on, and empty parties close', () => {
  const s = setup();
  const { code } = s.party('create', 1);
  s.party('join', 2, { code });
  s.wait(PARTY.hostAwayMs + 5000, code, [2]);
  const v = s.party('poll', 2, { code });
  assert.equal(v.host, v.you);
  assert.equal(v.members[0].away, true);
  s.wait(PARTY.goneMs, code, [2]);
  s.wait(10_000, code); // everyone away: not worth joining, but still there to come back to
  assert.equal(s.list().length, 0);
  assert.equal(s.party('poll', 2, { code }).members.length, 1);
  s.party('leave', 2, { code });
  assert.equal(s.list().length, 0);
});

test('random names are short and clean, and every character can be earned', () => {
  for (const a of ADJECTIVES) for (const b of ANIMALS) assert.ok(!isRude(`${a} ${b}`) && cleanName(`${a} ${b}`) === `${a} ${b}`, `${a} ${b}`);
  const none = { played: 0, gems: 0, rare: 0, wins: 0, skill: 0, longest: 0 };
  const lots = { played: 999, gems: 99, rare: 99, wins: 9, skill: 999, longest: 99 };
  assert.equal(CHARACTERS.filter((c) => isUnlocked(c, none)).length, 3);
  assert.equal(COLOURS.filter((c) => isUnlocked(c, none)).length, 1);
  assert.ok([...CHARACTERS, ...COLOURS].every((c) => isUnlocked(c, lots)));
  assert.equal(cleanAvatar('jaguar.frost'), 'jaguar.frost');
});
