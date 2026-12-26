// A game in progress, in any mode, and what happens to it when it ends.
//
//   daily      today's challenge: once a day, counts for the streak and leaderboard
//   unlimited  random sets of seven, one after another: its own records
//   practice   one category, or a past day replayed: only updates category bests
//
// Every round stores the moment it began. The next round begins when the player asks for it.
import { RULES } from './config.js';
import { roundAt } from './core/clock.js';
import { dayNumber, pickSet, questionsForDay } from './core/daily.js';
import { rollUp } from './core/progress.js';
import { gameRating, skillFrom } from './core/rating.js';
import { applyEntry, pointsFor, scoreRound, summarise } from './core/scoring.js';
import { BANK, KNOWN_WORDS, byId } from './data/index.js';
import { store } from './store.js';
import { api } from './api.js';
import { sync } from './account.js';

const RECENT = 120; // Unlimited won't repeat a category until this many others have been played
const ABANDONED = 2 * 3_600_000;

// The server's clock decides which day it is, so a wrong clock on a phone doesn't matter.
let offset = 0;
export const setServerTime = (now) => { offset = Math.abs(now - Date.now()) > 5000 ? now - Date.now() : 0; };
export const serverNow = () => Date.now() + offset;
export const today = () => dayNumber(serverNow());
export const questionsOn = (day) => questionsForDay(BANK, day);
export const resultFor = (day) => store.get().results[day] ?? null;
export const inProgress = (mode) => store.get().sessions[mode] ?? null;

/** Categories free to use outside the daily challenge. Today's and the coming week's are kept a surprise. */
export function openCategories() {
  const held = new Set();
  const from = resultFor(today()) ? today() + 1 : today();
  for (let day = from; day <= today() + RULES.heldBackDays; day++) questionsOn(day).forEach((q) => held.add(q.id));
  return BANK.filter((q) => !held.has(q.id));
}

// ---------- Starting ----------

function open(mode, ids, extra = {}) {
  store.update((s) => { s.sessions[mode] = { mode, ids, rounds: [newRound()], ...extra }; });
}
const newRound = () => ({ start: Date.now(), seen: 0, log: [] });

export function startDaily() {
  store.reload();
  const day = today();
  if (resultFor(day) || inProgress('daily')) return;
  open('daily', questionsOn(day).map((q) => q.id), { day, online: false });
  api.start(day).then((res) => {
    if (res.startedAt) store.update((s) => { if (s.sessions.daily?.day === day) s.sessions.daily.online = true; });
    if (res.nameTaken) store.update((s) => { s.player.taken = s.player.name; s.player.name = ''; }); // the name box asks for another
  });
}

/** Starts the next set of seven. With `fresh`, the run's total starts again from zero too. */
export function startUnlimited({ fresh = false } = {}) {
  const pool = openCategories();
  const recent = new Set(store.get().unlimited.recent);
  const picks = pickSet(Math.random, pool.filter((q) => !recent.has(q.id)), pool);
  if (fresh) endRun();
  store.update((s) => { s.unlimited.run ??= { score: 0, rounds: 0, sets: 0 }; });
  open('unlimited', picks.map((q) => q.id));
}

export function endRun() {
  store.update((s) => { s.unlimited.run = null; delete s.sessions.unlimited; });
}

export const startPractice = (id) => open('practice', [id]);
export const startReplay = (day) => open('practice', questionsOn(day).map((q) => q.id), { day });

// ---------- Playing ----------

export class Session {
  /** The game in progress for a mode, or null if there isn't one. */
  static load(mode) {
    const data = inProgress(mode);
    if (!data) return null;
    if (data.ids.every((id) => byId.has(id))) return new Session(data);
    store.update((s) => { delete s.sessions[mode]; }); // a category was removed from the game since
    return null;
  }

  constructor(data) {
    this.mode = data.mode;
    this.day = data.day;
    this.questions = data.ids.map((id) => byId.get(id));
    this.rounds = data.rounds.map((r, i) => scoreRound(this.questions[i], r.log, KNOWN_WORDS));
    this.watch();
  }

  get data() { return inProgress(this.mode); }
  get index() { return this.rounds.length - 1; }
  get question() { return this.questions[this.index]; }
  get round() { return this.rounds[this.index]; }
  get isLast() { return this.rounds.length === this.questions.length; }
  get score() { return this.rounds.reduce((sum, r) => sum + r.score, 0); }

  save(change) { store.update((s) => { const d = s.sessions[this.mode]; if (d) change(d.rounds[this.index], d); }); }

  watch() {
    const { start, seen } = this.data.rounds[this.index];
    this.start = start;
    this.latest = this.base = Math.max(Date.now() - start, seen);
    this.opened = performance.now();
    this.saved = this.latest;
  }

  /** Time in this round. It only moves forward, whatever happens to the device's clock. */
  position() {
    this.latest = Math.max(this.latest, Date.now() - this.start, this.base + performance.now() - this.opened);
    const at = roundAt(this.latest);
    if (this.latest - this.saved > 1000 && at.phase !== 'over') {
      this.saved = this.latest;
      this.save((r) => { r.seen = Math.round(this.latest); });
    }
    return at;
  }

  submit(text) {
    const result = applyEntry(this.round, this.question, text, KNOWN_WORDS);
    if (result.status !== 'empty') this.save((r) => { r.log = [...this.round.log]; });
    return { ...result, answer: this.question.answers[result.index] };
  }

  /** At the buzzer, a finished word still in the box counts. A half-typed one is ignored. */
  settle(text) {
    const trial = scoreRound(this.question, [...this.round.log, text], KNOWN_WORDS);
    if (trial.found.length > this.round.found.length) this.submit(text);
  }

  /** Records the round that just ended. Does nothing the second time. */
  endRound() {
    if (this.data.rounds[this.index].done) return;
    this.save((r) => { r.done = true; });
    const record = this.record();
    store.update((s) => {
      const best = s.bests[record.id];
      this.previousBest = best?.score ?? null;
      if (record.score > (best?.score ?? 0)) s.bests[record.id] = { score: record.score, at: Date.now() };
      if (this.mode === 'practice') return;
      if (record.found.some((a) => a.gem)) s.gems[record.id] ??= Date.now();
      if (this.mode === 'unlimited') {
        const { run } = s.unlimited;
        run.score += record.score;
        run.rounds++;
        s.unlimited.recent = [...s.unlimited.recent, record.id].slice(-RECENT);
        if (run.score > (s.unlimited.bestRun?.score ?? 0)) s.unlimited.bestRun = { ...run };
      }
    });
    if (this.isLast) this.finish();
  }

  record(index = this.index) { return roundRecord(this.questions[index], this.rounds[index]); }

  next() {
    this.save((r, d) => { d.rounds.push(newRound()); });
    this.rounds.push(scoreRound(this.questions[this.rounds.length], [], KNOWN_WORDS));
    this.watch();
  }

  /** Saves the finished game. The session itself stays until the player leaves its last review. */
  finish() {
    const rounds = this.questions.map((q, i) => this.rounds[i] ?? scoreRound(q, [], KNOWN_WORDS));
    const result = {
      mode: this.mode, day: this.day, at: Date.now(), ...summarise(rounds),
      // Saved in full, so old results stay the same if the question bank changes later.
      rounds: rounds.map((r, i) => roundRecord(this.questions[i], r)),
    };
    store.update((s) => {
      if (this.mode === 'daily') {
        s.results[this.day] ??= { ...result, entries: rounds.map((r) => r.log), online: this.data.online ? 'waiting' : 'no' };
      } else if (this.mode === 'unlimited') {
        const u = s.unlimited;
        u.run.sets++;
        if (u.run.score >= u.bestRun?.score) u.bestRun = { ...u.run };
        u.sets.push(result);
        rollUp(u);
      }
      s.last[this.mode] = result;
      s.bestSkill = Math.max(s.bestSkill, skillFrom(ratings(s)));
    });
    if (this.mode === 'daily') sendResult(this.day).then(sync); else sync();
  }

  close() { store.update((s) => { delete s.sessions[this.mode]; }); }
}

export function roundRecord(q, r) {
  const missed = [...new Map(r.log.filter((text) => !scoreRound(q, [text], KNOWN_WORDS).found.length).map((t) => [t.toLowerCase(), t])).values()];
  return {
    id: q.id, prompt: q.prompt, score: r.score, submitted: r.submitted, missed,
    found: r.found.map((n) => ({ name: q.answers[n].name, points: pointsFor(q.answers[n]), gem: q.answers[n].gem })),
  };
}

/** Finished sets that count towards the rating, oldest first. */
export const ratedGames = (s = store.get()) => [...Object.values(s.results), ...s.unlimited.sets]
  .sort((a, b) => (a.at ?? a.finishedAt) - (b.at ?? b.finishedAt));
const ratings = (s) => ratedGames(s).map((g) => gameRating(g.rounds));
export const skill = () => skillFrom(ratings(store.get()));

/** Tidies up games left behind: rounds that ran out while away, and dailies abandoned on an earlier day. */
export function catchUp() {
  if (store.get().version < store.VERSION) upgrade();
  for (const mode of Object.keys(store.get().sessions)) {
    const session = Session.load(mode);
    if (!session) continue;
    if (session.position().phase === 'over') session.endRound();
    if (mode !== 'daily') continue;
    if (resultFor(session.day) && session.day !== today()) session.close();
    else if (session.day < today() && Date.now() - session.start > ABANDONED) { session.finish(); session.close(); }
  }
}

/** Brings a save from the first version of the game up to date. */
function upgrade() {
  const old = store.get().attempt;
  store.update((s) => { delete s.attempt; s.version = store.VERSION; });
  if (old && !resultFor(old.day) && old.answers.some((a) => a.length)) {
    open('daily', questionsOn(old.day).map((q) => q.id), { day: old.day, online: old.online, rounds: old.answers.map((log) => ({ start: 0, seen: 0, log, done: true })) });
    const session = Session.load('daily');
    session.finish();
    session.close();
  }
  store.update((s) => {
    for (const result of Object.values(s.results)) for (const r of result.rounds) {
      if (r.found.some((a) => a.gem)) s.gems[r.id] ??= result.finishedAt;
      if (r.score > (s.bests[r.id]?.score ?? 0)) s.bests[r.id] = { score: r.score, at: result.finishedAt };
    }
    s.bestSkill = Math.max(s.bestSkill, skillFrom(ratings(s)));
  });
}

// ---------- Talking to the server ----------

/** Sends a finished score to the leaderboard. Tries again later if the connection drops. */
export async function sendResult(day) {
  const result = resultFor(day);
  if (result?.online !== 'waiting') return;
  const res = await api.finish(day, result.entries);
  if (res.offline) return;
  store.update((s) => { s.results[day].online = res.error ? 'no' : 'yes'; });
}

export async function reportMissing(questionId, answer) {
  const res = await api.report(questionId, answer);
  if (res.offline) store.update((s) => { s.reports = [...s.reports, [questionId, answer]].slice(-50); });
  return res;
}

export async function sendWaiting() {
  for (const result of Object.values(store.get().results)) await sendResult(result.day);
  const left = [];
  for (const [id, answer] of store.get().reports) if ((await api.report(id, answer)).offline) left.push([id, answer]);
  store.update((s) => { s.reports = left; });
}
