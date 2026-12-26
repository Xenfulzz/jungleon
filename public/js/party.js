// This browser's side of a party. The server runs the game: this asks it for news about once a second,
// sends the answers typed so far, and keeps time between messages.
import { api } from './api.js';
import { myAvatar } from './ui/avatars.js';
import { RULES } from './config.js';
import { ROUND_MS, roundAt } from './core/clock.js';
import { applyEntry, scoreRound } from './core/scoring.js';
import { KNOWN_WORDS, byId } from './data/index.js';
import { roundRecord } from './session.js';
import { store } from './store.js';

const LOG = 'jungle-party-round'; // this round's answers, so a refresh doesn't lose them
const about = () => ({ name: store.get().partyName || store.player().name, avatar: myAvatar() });

export const createParty = () => api.party('create', about());
export const joinParty = (code) => api.party('join', { ...about(), code });

export class Party {
  /** `onchange` runs after every piece of news. `onend` runs once, with a message, if we're out. */
  constructor(view, onchange, onend) {
    Object.assign(this, { onchange, onend, stopped: false, offline: false, log: [], trip: Infinity });
    this.take(view, performance.now(), 0);
    this.plan();
    this.onShow = () => { if (!document.hidden) this.poll(); };
    document.addEventListener('visibilitychange', this.onShow);
  }

  get me() { return this.view.members.find((m) => m.id === this.view.you); }
  get isHost() { return this.view.host === this.view.you; }
  get playing() { return this.view.state === 'playing' && !this.me.waiting; }
  get question() { return byId.get(this.view.question); }
  get isLast() { return this.view.index === RULES.rounds - 1; }

  /** Takes in the server's news. `trip` is how long the message took, to work out when the round really began. */
  take(view, arrived, trip) {
    const before = this.view;
    this.view = view;
    if (view.state !== 'playing') return;
    if (before?.game !== view.game || before?.index !== view.index || before.state !== 'playing') {
      this.trip = Infinity;
      const id = [view.code, view.game, view.index, view.you].join();
      const saved = (() => { try { return JSON.parse(sessionStorage.getItem(LOG)); } catch { return null; } })();
      this.logId = id;
      this.log = saved?.id === id ? saved.log : [];
      this.round = scoreRound(this.question, this.log, KNOWN_WORDS);
    }
    if (trip < this.trip) { this.trip = trip; this.began = arrived - view.elapsed - trip / 2; }
  }

  /** Where the round is now: { phase, left }, with the reading time left once it's over. */
  position() {
    const elapsed = performance.now() - this.began;
    const at = roundAt(elapsed);
    return at.phase === 'over' ? { phase: 'over', left: Math.max(0, ROUND_MS + this.view.reviewMs - elapsed) } : at;
  }

  submit(text) {
    const result = applyEntry(this.round, this.question, text, KNOWN_WORDS);
    if (result.status !== 'empty') {
      this.log.push(text);
      try { sessionStorage.setItem(LOG, JSON.stringify({ id: this.logId, log: this.log })); } catch { /* it still counts */ }
    }
    return { ...result, answer: this.question.answers[result.index] };
  }
  /** At the buzzer, a finished word still in the box counts. */
  settle(text) {
    if (scoreRound(this.question, [...this.log, text], KNOWN_WORDS).found.length > this.round.found.length) this.submit(text);
    this.poll();
  }
  record() { return roundRecord(this.question, this.round); }

  /** Sends something to the server and takes in its answer. Returns an error message, or nothing. */
  async send(path, data = {}) {
    const from = performance.now();
    const res = await api.party(path, { code: this.view.code, ...data });
    if (this.stopped) return null;
    this.offline = Boolean(res.offline);
    if (res.code) {
      // An older answer can arrive after a newer one. Never step back a round.
      const { game, index = -1, state } = this.view;
      const old = res.game < game || (res.game === game && state !== 'lobby' && (res.state === 'lobby' || (state === 'done' && res.state === 'playing') || (res.state === 'playing' && res.index < index)));
      if (!old) this.take(res, performance.now(), performance.now() - from);
      this.onchange();
      return null;
    }
    if (path === 'poll' && [403, 404, 410].includes(res.status)) { this.stop(); this.onend(res.error); return null; }
    if (path === 'poll') this.onchange();
    return res.offline ? 'The game server can’t be reached. Please try again.' : res.error;
  }

  async poll() {
    if (this.stopped || this.polling) { this.again = this.polling; return; }
    this.polling = true;
    clearTimeout(this.timer);
    const { game, index } = this.view;
    await this.send('poll', this.playing ? { answers: { game, index, entries: this.log } } : {});
    this.polling = false;
    if (this.again) { this.again = false; this.poll(); } else this.plan();
  }
  plan() {
    if (this.stopped) return;
    let wait = 1000;
    if (this.view.state === 'playing') { // be ready the moment the next category starts
      const left = ROUND_MS + this.view.reviewMs - (performance.now() - this.began);
      if (left > 0) wait = Math.min(wait, left + 60);
    }
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.poll(), wait);
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    document.removeEventListener('visibilitychange', this.onShow);
  }
  leave() { this.stop(); api.party('leave', { code: this.view.code }); }
}
