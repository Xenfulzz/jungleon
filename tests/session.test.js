// Plays the game modes without a browser, using a pretend clock and save file.
import test from 'node:test';
import assert from 'node:assert/strict';

const files = new Map();
let clock = Date.parse('2027-01-10T12:00:00Z'); // challenge #16
Date.now = () => clock;
globalThis.window = { addEventListener() {} };
globalThis.localStorage = { getItem: (k) => files.get(k) ?? null, setItem: (k, v) => files.set(k, v) };
globalThis.fetch = () => Promise.reject(new Error('offline'));

const { store } = await import('../public/js/store.js');
const s = await import('../public/js/session.js');
const { BANK, byId } = await import('../public/js/data/index.js');
const { statistics } = await import('../public/js/core/stats.js');
const KEY = 'jungle-save-v1';
const later = (ms) => { clock += ms; };
const reset = (save) => { files.clear(); if (save) files.set(KEY, JSON.stringify(save)); store.reload(); };
const saved = () => JSON.parse(files.get(KEY));

function playSet(session, count = 2, gem = false) {
  for (;;) {
    later(4000);
    assert.equal(session.position().phase, 'play');
    const q = session.question;
    q.answers.filter((a) => !a.gem).slice(0, count).forEach((a) => session.submit(a.name));
    if (gem) session.submit(q.answers[q.gemIndex].name);
    later(30_000);
    assert.equal(session.position().phase, 'over');
    session.endRound();
    if (session.isLast) return;
    session.next();
  }
}

test('daily: rounds wait for the player, and time can’t be won back', () => {
  reset();
  s.startDaily();
  let session = s.Session.load('daily');
  assert.equal(session.position().phase, 'intro');
  later(10_000);
  const { left } = session.position();
  session.submit(session.question.answers[0].name);
  session = s.Session.load('daily'); // a refresh
  assert.ok(session.position().left <= left);
  assert.equal(session.round.found.length, 1);
  clock -= 3_600_000; // the device's clock is set back an hour
  assert.ok(s.Session.load('daily').position().left <= left + 1000);
  clock += 3_600_000;
  later(20_000);
  s.catchUp(); // the round ran out while the player was away
  session = s.Session.load('daily');
  later(5 * 3_600_000);
  assert.equal(session.index, 0, 'still on the round 1 review');
  assert.equal(session.position().phase, 'over');
  session.next();
  assert.equal(session.position().phase, 'intro');
  assert.equal(session.index, 1);
});

test('daily: one attempt, with a saved result', () => {
  reset();
  s.startDaily();
  playSet(s.Session.load('daily'), 3, true);
  const day = s.today();
  const result = s.resultFor(day);
  assert.equal(result.rounds.length, 7);
  assert.equal(result.correct, 28);
  assert.equal(Object.keys(saved().gems).length, 7);
  s.Session.load('daily').close();
  s.startDaily();
  assert.equal(s.inProgress('daily'), null);
});

test('daily: left half finished, it is closed the next day with what was scored', () => {
  reset();
  s.startDaily();
  const day = s.today();
  const session = s.Session.load('daily');
  later(5000);
  session.submit(session.question.answers[0].name);
  later(86_400_000);
  s.catchUp();
  assert.equal(s.resultFor(day).correct, 1);
  assert.equal(s.inProgress('daily'), null);
});

test('unlimited: own records, seven subjects, no repeats, nothing from coming dailies', () => {
  reset();
  const held = new Set();
  for (let d = s.today(); d <= s.today() + 7; d++) s.questionsOn(d).forEach((q) => held.add(q.id));
  const seen = [];
  for (let n = 0; n < 6; n++) {
    s.startUnlimited();
    const session = s.Session.load('unlimited');
    assert.equal(new Set(session.questions.map((q) => q.subject)).size, 7);
    seen.push(...session.questions.map((q) => q.id));
    playSet(session, n + 1);
    session.close();
  }
  assert.equal(new Set(seen).size, 42);
  assert.ok(seen.every((id) => !held.has(id)));
  const { unlimited, results } = saved();
  assert.equal(unlimited.sets.length, 6);
  assert.equal(unlimited.run.sets, 6);
  assert.equal(unlimited.bestRun.score, unlimited.sets.reduce((sum, g) => sum + g.score, 0));
  assert.deepEqual(results, {});
  s.startUnlimited({ fresh: true });
  assert.equal(saved().unlimited.run.score, 0);
  assert.ok(saved().unlimited.bestRun.score > 0);
});

test('practice and replays change nothing but category bests', () => {
  reset();
  const q = s.openCategories()[0];
  s.startPractice(q.id);
  playSet(s.Session.load('practice'), 4, true);
  s.startReplay(3);
  playSet(s.Session.load('practice'), 2, true);
  const save = saved();
  assert.ok(save.bests[q.id].score > 0);
  assert.deepEqual([save.results, save.gems, save.unlimited.sets, save.bestSkill], [{}, {}, [], 0]);
  assert.equal(save.last.practice.day, 3);
  assert.equal(s.ratedGames().length, 0);
});

test('statistics add up across modes', () => {
  reset();
  s.startDaily();
  playSet(s.Session.load('daily'), 2);
  s.startUnlimited();
  playSet(s.Session.load('unlimited'), 4, true);
  const stats = statistics(store.get(), s.ratedGames(), s.today(), byId);
  const [daily] = Object.values(store.get().results);
  const [set] = store.get().unlimited.sets;
  assert.equal(stats.played, 2);
  assert.equal(stats.highest, set.score);
  assert.equal(stats.average, Math.round((daily.score + set.score) / 2));
  assert.deepEqual([stats.streak, stats.longest, stats.gems, stats.rated], [1, 1, 7, 2]);
});

test('a save from the first version is kept', () => {
  const q = s.questionsOn(1)[0];
  const gem = q.answers[q.gemIndex].name;
  reset({
    settings: { sound: false, volume: 0.6, calm: true }, player: { id: 'a', secret: 'b', name: 'Moss' }, briefed: true, attempt: null,
    results: { 1: { day: 1, finishedAt: 5, score: 500, correct: 1, submitted: 1, accuracy: 100, best: 0, worst: 1, online: 'yes', entries: [], rounds: s.questionsOn(1).map((x, i) => ({ id: x.id, prompt: x.prompt, score: i ? 0 : 500, submitted: 1, missed: [], found: i ? [] : [{ name: gem, points: 500, gem: true }] })) } },
  });
  s.catchUp();
  const save = saved();
  assert.equal(save.version, 3);
  assert.equal(save.results[1].score, 500);
  assert.equal(save.player.name, 'Moss');
  assert.ok(save.gems[q.id] && save.bests[q.id].score === 500 && save.bestSkill > 0);
  assert.deepEqual([save.settings.calm, save.settings.muted, save.settings.ambientOn], [true, false, true]);
});

test('settings are remembered, including mute', () => {
  reset();
  store.update((x) => { x.settings.muted = true; x.settings.ambient = 0.1; });
  store.reload();
  assert.deepEqual([store.get().settings.muted, store.get().settings.ambient, store.get().settings.ui], [true, 0.1, 0.5]);
  assert.equal(BANK.length, byId.size);
});

test('jungle sounds start quietly, without changing a volume someone chose', () => {
  reset();
  assert.equal(store.get().settings.ambient, 0.2);
  const ambientAfter = (version, ambient) => {
    reset({ version, settings: { muted: false, ambientOn: true, ambient, ui: 0.5, game: 0.6, calm: false } });
    s.catchUp();
    store.update(() => {});
    store.reload();
    return store.get().settings.ambient;
  };
  assert.equal(ambientAfter(2, 0.45), 0.2); // never touched
  assert.equal(ambientAfter(2, 0.7), 0.7);
  assert.equal(ambientAfter(2, 0), 0);
  assert.equal(ambientAfter(3, 0.45), 0.45); // chosen since
});

test('a daily in progress survives the update', () => {
  reset();
  s.startDaily();
  let session = s.Session.load('daily');
  later(5000);
  session.submit(session.question.answers[0].name);
  later(30_000);
  session.endRound();
  session.next();
  reset({ ...saved(), version: 2 });
  s.catchUp();
  session = s.Session.load('daily');
  assert.equal(session.index, 1);
  assert.equal(saved().sessions.daily.rounds.length, 2);
  assert.equal(saved().version, 3);
});
