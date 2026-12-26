// Google sign-in, tested with pretend Google keys and accounts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { openDatabase } from '../server/db.js';
import { createApi } from '../server/api.js';
import { googleVerifier } from '../server/google.js';
import { checkProgress, emptyProgress, KEEP_SETS, mergeProgress, progressOf } from '../public/js/core/progress.js';
import { BANK } from '../public/js/data/index.js';
import { questionsForDay } from '../public/js/core/daily.js';
import { TOTAL_MS } from '../public/js/core/clock.js';

const CLIENT = 'jungleon.apps.googleusercontent.com';
const DAY = 3;
const START = Date.parse('2026-12-28T10:00:00Z');
const google = generateKeyPairSync('rsa', { modulusLength: 2048 });
const crook = generateKeyPairSync('rsa', { modulusLength: 2048 });
const b64 = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
function credential(sub, { key = google.privateKey, head = {}, ...claims } = {}) {
  const body = b64({ alg: 'RS256', kid: 'k1', ...head }) + '.' + b64({ iss: 'https://accounts.google.com', aud: CLIENT, sub, iat: START / 1000, exp: START / 1000 + 3600, ...claims });
  return body + '.' + sign('RSA-SHA256', Buffer.from(body), key).toString('base64url');
}
function setup() {
  let time = START;
  const now = () => time;
  const db = openDatabase(':memory:');
  const verifyGoogle = googleVerifier({ clientId: CLIENT, now, fetchKeys: async () => ({ keys: [{ ...google.publicKey.export({ format: 'jwk' }), kid: 'k1' }], lasts: 3_600_000 }) });
  const api = createApi(db, { now, verifyGoogle });
  const count = (table) => db.prepare(`SELECT COUNT(*) n FROM ${table}`).get().n;
  return { db, count, verifyGoogle, wait: (ms) => { time += ms; }, post: async (path, body) => api['POST /api/' + path]({ body }), board: () => api['GET /api/leaderboard']({ query: new URLSearchParams({ day: DAY }) }) };
}
const who = (n) => ({ playerId: `player-number-${n}-abcdef`, secret: `secret-number-${n}-abcdef` });
const answers = (n) => questionsForDay(BANK, DAY).map((q) => q.answers.slice(0, n).map((a) => a.name));
const refused = (promise, status) => assert.rejects(promise, (e) => e.status === status);
const game = (at, score, extra = {}) => ({ at, score, rounds: [{ id: 'q', prompt: 'Q', score, found: [{ name: 'a', points: score }], missed: [] }], ...extra });
const saveWith = (change) => { const s = emptyProgress(); change(s); return s; };

test('only genuine, current Google credentials for this game are accepted', async () => {
  const { verifyGoogle: check, wait } = setup();
  assert.equal(await check(credential('ann')), 'ann');
  assert.equal(await check(credential('ann', { iss: 'accounts.google.com' })), 'ann');
  const good = credential('ann').split('.');
  const bad = {
    'signed by someone else': credential('ann', { key: crook.privateKey }), 'for another app': credential('ann', { aud: 'other' }), 'another issuer': credential('ann', { iss: 'https://evil.example' }),
    'expired': credential('ann', { exp: START / 1000 - 120 }), 'no expiry': credential('ann', { exp: undefined }), 'from the future': credential('ann', { iat: START / 1000 + 600 }),
    'no signature': [good[0], good[1], ''].join('.'), 'alg none': credential('ann', { head: { alg: 'none' } }), 'alg swap': credential('ann', { head: { alg: 'HS256' } }), 'unknown key': credential('ann', { head: { kid: 'k2' } }),
    'swapped person': [good[0], b64({ iss: 'accounts.google.com', aud: CLIENT, sub: 'bob', iat: START / 1000, exp: START / 1000 + 3600 }), good[2]].join('.'),
    'nonsense': 'a.b.c', 'empty': '', 'not text': 5, 'number id': credential(12),
  };
  for (const [name, value] of Object.entries(bad)) assert.equal(await check(value), null, name);
  assert.equal(await googleVerifier({ clientId: '' })(credential('ann')), null, 'switched off');
  wait(2 * 3_600_000);
  assert.equal(await check(credential('ann')), null, 'later');
});

test('signing in on a second device brings the same player and progress', async () => {
  const s = setup();
  await s.post('start', { ...who(1), day: DAY, name: 'Moss' });
  const one = await s.post('account/google', { ...who(1), credential: credential('ann') });
  assert.deepEqual([one.playerId, one.name, one.isNew], [who(1).playerId, 'Moss', true]);
  const sent = await s.post('sync', { ...who(1), revision: null, changes: saveWith((p) => { p.gems.x = 5; p.results[1] = game(10, 300); }) });
  const two = await s.post('account/google', { ...who(2), credential: credential('ann') });
  assert.deepEqual([two.playerId, two.name, two.isNew], [who(1).playerId, 'Moss', false]);
  const second = { playerId: two.playerId, secret: who(2).secret };
  const got = await s.post('sync', { ...second, revision: null, changes: saveWith((p) => { p.gems.y = 6; }) });
  assert.deepEqual(got.progress.gems, { x: 5, y: 6 });
  assert.equal(got.progress.results[1].score, 300);
  // The first device is told about the change, then there's nothing more to say
  const back = await s.post('sync', { ...who(1), revision: sent.revision, changes: emptyProgress() });
  assert.deepEqual(back.progress.gems, { x: 5, y: 6 });
  assert.equal((await s.post('sync', { ...who(1), revision: back.revision, changes: emptyProgress() })).progress, undefined);
  assert.equal(s.count('players'), 1);
});

test('one leaderboard place per person: the first finish counts', async () => {
  const s = setup();
  await s.post('start', { ...who(1), day: DAY });
  await s.post('account/google', { ...who(1), credential: credential('ann') });
  await s.post('start', { ...who(2), day: DAY, name: 'Fern' });
  s.wait(TOTAL_MS);
  await s.post('finish', { ...who(1), day: DAY, rounds: answers(1) });
  s.wait(60_000);
  await s.post('finish', { ...who(2), day: DAY, rounds: answers(5) }); // a second go, signed out
  assert.equal(s.board().players, 1); // the first hasn't chosen a name yet
  const first = s.db.prepare('SELECT MIN(score) n FROM attempts').get().n;
  await s.post('account/google', { ...who(2), credential: credential('ann') });
  assert.deepEqual([s.board().players, s.board().top[0].score, s.board().top[0].name], [1, first, 'Fern']);
});

test('accounts are kept apart', async () => {
  const s = setup();
  await s.post('account/google', { ...who(1), credential: credential('ann') });
  await s.post('sync', { ...who(1), revision: null, changes: saveWith((p) => { p.gems.x = 5; }) });
  await refused(s.post('account/google', { ...who(1), credential: 'fake' }), 401);
  await refused(s.post('account/google', { playerId: who(1).playerId, secret: who(9).secret, credential: credential('bob') }), 403);
  await refused(s.post('sync', { playerId: who(1).playerId, secret: who(9).secret, changes: {} }), 403);
  await s.post('start', { ...who(3), day: DAY });
  await refused(s.post('sync', { ...who(3), changes: {} }), 403); // playing, but not signed in
  // Bob signs in on a browser still using Ann's account: he gets his own
  const bob = await s.post('account/google', { ...who(1), credential: credential('bob') });
  assert.notEqual(bob.playerId, who(1).playerId);
  assert.deepEqual((await s.post('sync', { playerId: bob.playerId, secret: who(1).secret, revision: null, changes: {} })).progress.gems, {});
});

test('signing out locks that browser out, and deleting removes everything', async () => {
  const s = setup();
  await s.post('start', { ...who(1), day: DAY });
  await s.post('account/google', { ...who(1), credential: credential('ann') });
  await s.post('account/google', { ...who(2), credential: credential('ann') });
  await s.post('sync', { ...who(1), changes: {} });
  await s.post('account/signout', who(1));
  await refused(s.post('sync', { ...who(1), changes: {} }), 403);
  const second = { playerId: who(1).playerId, secret: who(2).secret };
  await s.post('sync', { ...second, changes: saveWith((p) => { p.gems.x = 1; }) });
  await s.post('account/delete', second);
  assert.deepEqual(['players', 'accounts', 'devices', 'progress', 'attempts'].map(s.count), [0, 0, 0, 0, 0]);
});

test('progress combines the same way in any order, and never counts twice', () => {
  const a = saveWith((p) => { p.results = { 1: game(10, 100), 2: game(50, 900) }; p.bests.q = { score: 5, at: 1 }; p.bestSkill = 300; p.unlimited.sets = [game(20, 1), game(30, 2)]; p.unlimited.bestRun = { score: 9 }; });
  const b = saveWith((p) => { p.results = { 2: game(40, 200), 3: game(60, 300) }; p.bests.q = { score: 8, at: 2 }; p.unlimited.sets = [game(25, 3), game(30, 2)]; p.unlimited.bestRun = { score: 12 }; });
  const ab = mergeProgress(a, b);
  assert.deepEqual(ab, mergeProgress(b, a));
  assert.deepEqual(mergeProgress(ab, b), ab);
  assert.equal(ab.results[2].score, 200); // finished first
  assert.deepEqual(ab.unlimited.sets.map((x) => x.at), [20, 25, 30]);
  assert.deepEqual([ab.bests.q.score, ab.bestSkill, ab.unlimited.bestRun.score], [8, 300, 12]);
});

test('very long histories are totalled once, even when only the changes are sent', () => {
  const all = Array.from({ length: KEEP_SETS + 30 }, (_, i) => game(i + 1, 10));
  let device = emptyProgress();
  let server = emptyProgress();
  let sent = 0;
  for (const set of all) {
    device = mergeProgress(device, saveWith((p) => { p.unlimited.sets = [set]; p.unlimited.older = device.unlimited.older; }));
    if (set.at % 7 === 0) { server = mergeProgress(server, checkProgress(progressOf(device, sent))); sent = set.at; }
  }
  server = mergeProgress(server, progressOf(device, sent));
  const other = mergeProgress(emptyProgress(), server);
  for (const p of [device, server, other]) {
    assert.equal(p.unlimited.sets.length, KEEP_SETS);
    assert.deepEqual([p.unlimited.older.games, p.unlimited.older.score], [30, 300]);
  }
});

test('broken or hostile saves are cleaned', () => {
  const evil = JSON.parse('{"results":{"__proto__":{"at":1},"1":{"at":1,"score":-5,"rounds":[]},"2":"x","3":{"at":1,"score":1,"rounds":[{"id":"a","score":1,"found":5,"missed":[]}]}},"gems":{"__proto__":1,"ok":2,"bad":"x"},"bestSkill":99999,"unlimited":{"sets":[null,{"at":0}],"older":{"games":"9"}}}');
  const clean = checkProgress(evil);
  assert.deepEqual([clean.results, clean.gems, clean.bestSkill, clean.unlimited.sets, clean.unlimited.older.games], [{}, { ok: 2 }, 1000, [], 0]);
  for (const x of [null, 5, [], 'x']) assert.deepEqual(checkProgress(x), emptyProgress());
});
