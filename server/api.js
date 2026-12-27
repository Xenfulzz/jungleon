// The game's API. Scores are never taken from the browser: it sends the words the player
// typed, and the server marks them again with the same rules and answer lists.
import { createHash } from 'node:crypto';
import { GOOGLE_CLIENT_ID, RULES } from '../public/js/config.js';
import { dayDate, dayNumber, dayId, questionsForDay } from '../public/js/core/daily.js';
import { TOTAL_MS } from '../public/js/core/clock.js';
import { scoreRound, summarise } from '../public/js/core/scoring.js';
import { checkAnswer } from '../public/js/core/validate.js';
import { toKey } from '../public/js/core/normalize.js';
import { BANK, KNOWN_WORDS, byId } from '../public/js/data/index.js';
import { cleanName, defaultName, isRude, nameKeeper, nameKey } from './names.js';
import { accountRoutes } from './accounts.js';
import { partyRoutes } from './party.js';
import { googleVerifier } from './google.js';

const EARLY = 3_000; // allowance for clock and network differences
export const ONLINE_MS = 75_000; // someone counts as online for this long after their game last checked in
const ID = /^[a-zA-Z0-9-]{16,64}$/;

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const need = (ok, status, message) => { if (!ok) throw new ApiError(status, message); };
const hashOf = (text) => createHash('sha256').update(text).digest('hex');

// The name to show others. Checked here too, so names saved before a word was blocked are covered.
const publicName = (player) => (isRude(player.name) ? defaultName(player.id) : player.name);

export function createApi(db, { now = Date.now, verifyGoogle = googleVerifier({ clientId: GOOGLE_CLIENT_ID }) } = {}) {
  const sql = {
    player: db.prepare('SELECT * FROM players WHERE id = ?'),
    device: db.prepare('SELECT 1 FROM devices WHERE secret_hash = ? AND player_id = ?'),
    addPlayer: db.prepare('INSERT INTO players (id, secret_hash, name, created_at) VALUES (?, ?, ?, ?)'),
    attempt: db.prepare("SELECT * FROM attempts WHERE player_id = ? AND mode = 'daily' AND challenge = ?"),
    start: db.prepare("INSERT INTO attempts (player_id, mode, challenge, started_at) VALUES (?, 'daily', ?, ?)"),
    finish: db.prepare('UPDATE attempts SET finished_at = ?, score = ?, correct = ?, submitted = ?, rounds = ? WHERE id = ? AND finished_at IS NULL'),
    // Only players who chose a name are on the leaderboard. A score made before that shows up once they do.
    top: db.prepare(`SELECT p.id, p.name, a.score, a.correct FROM attempts a JOIN players p ON p.id = a.player_id
      WHERE a.mode = 'daily' AND a.challenge = ? AND a.finished_at IS NOT NULL AND p.name_key IS NOT NULL ORDER BY a.score DESC, a.finished_at LIMIT 10`),
    count: db.prepare(`SELECT COUNT(*) n FROM attempts a JOIN players p ON p.id = a.player_id
      WHERE a.mode = 'daily' AND a.challenge = ? AND a.finished_at IS NOT NULL AND p.name_key IS NOT NULL`),
    better: db.prepare(`SELECT COUNT(*) n FROM attempts a JOIN players p ON p.id = a.player_id
      WHERE a.mode = 'daily' AND a.challenge = ? AND a.finished_at IS NOT NULL AND p.name_key IS NOT NULL
      AND (a.score > ? OR (a.score = ? AND a.finished_at < ?))`),
    report: db.prepare(`INSERT INTO reports (question_id, answer, answer_key, note, first_at, last_at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (question_id, answer_key) DO UPDATE SET count = count + 1, last_at = excluded.last_at`),
  };

  const { isFree, setName } = nameKeeper(db);
  const longEnough = (name) => nameKey(name).length >= 2;

  /** Finds the player, or creates them the first time. The secret proves it's the same browser. */
  function signIn({ playerId, secret }, create) {
    need(ID.test(playerId) && ID.test(secret), 400, 'Missing player details');
    const player = sql.player.get(playerId);
    if (player) {
      need(player.secret_hash === hashOf(secret) || sql.device.get(hashOf(secret), player.id), 403, 'Wrong player key');
      return player;
    }
    need(create, 404, 'Unknown player');
    sql.addPlayer.run(playerId, hashOf(secret), defaultName(playerId), now());
    return sql.player.get(playerId);
  }

  /** Whether this browser really is the player it says it is. Never creates one. */
  const ownsPlayer = (body) => { try { signIn(body, false); return true; } catch { return false; } };

  function board(day, playerId) {
    const id = dayId(day);
    const me = playerId && ID.test(playerId) ? sql.player.get(playerId) : null;
    const mine = me?.name_key ? sql.attempt.get(playerId, id) : null;
    return {
      day,
      players: sql.count.get(id).n,
      top: sql.top.all(id).map((r, i) => ({ rank: i + 1, name: publicName(r), score: r.score, correct: r.correct, you: r.id === playerId })),
      you: mine?.finished_at
        ? { rank: sql.better.get(id, mine.score, mine.score, mine.finished_at).n + 1, score: mine.score, name: publicName(me) }
        : null,
    };
  }

  // Who has the game open: scrambled player codes and when they last checked in. Only ever held in memory.
  const online = new Map();

  return {
    ...accountRoutes({ db, need, signIn, hashOf, findPlayer: (id) => sql.player.get(id), verifyGoogle, now }),
    ...partyRoutes({ need, ID, hashOf, isFree, ownsPlayer, now }),

    'GET /api/status': () => ({ ok: true, day: dayNumber(now()), now: now() }),

    'POST /api/online': ({ body }) => {
      need(ID.test(body.playerId), 400, 'Missing player details');
      const key = hashOf(body.playerId);
      online.delete(key); // so the newest is always last, and the oldest can be dropped from the front
      online.set(key, now());
      for (const [k, seen] of online) { if (now() - seen < ONLINE_MS && online.size <= 50_000) break; online.delete(k); }
      return { online: online.size };
    },

    'GET /api/leaderboard': ({ query }) => {
      const today = dayNumber(now());
      const day = Number(query.get('day') ?? today);
      need(Number.isInteger(day) && day >= 1 && day <= today, 400, 'No such day');
      return board(day, query.get('player'));
    },

    'POST /api/start': ({ body }) => {
      const today = dayNumber(now());
      need(body.day === today, 409, "That isn't today's challenge");
      const player = signIn(body, true);
      const existing = sql.attempt.get(player.id, dayId(today));
      const name = cleanName(body.name);
      // A name picked while offline might have been taken since. The browser is told, so it can ask for another.
      const nameTaken = longEnough(name) && !isRude(body.name) && !isRude(name) && !setName(player.id, name);
      if (!existing) sql.start.run(player.id, dayId(today), now());
      return { startedAt: existing?.started_at ?? now(), finished: Boolean(existing?.finished_at), ...(nameTaken && { nameTaken }) };
    },

    'POST /api/finish': ({ body }) => {
      const player = signIn(body, false);
      const { day, rounds } = body;
      need(Number.isInteger(day) && day >= 1 && day <= dayNumber(now()), 400, 'No such day');
      const attempt = sql.attempt.get(player.id, dayId(day));
      need(attempt, 409, "This attempt wasn't started online");
      if (attempt.finished_at) return board(day, player.id);
      // Players may pause between rounds to read the answers, so only the shortest possible time is fixed.
      need(now() - attempt.started_at >= TOTAL_MS - EARLY, 409, 'Finished too early');
      need(now() < dayDate(day + 2).getTime(), 409, 'Finished too late');
      need(Array.isArray(rounds) && rounds.length === RULES.rounds, 400, 'Expected seven rounds');
      const questions = questionsForDay(BANK, day);
      const marked = rounds.map((entries, i) => {
        need(Array.isArray(entries) && entries.length <= 120 && entries.every((e) => typeof e === 'string' && e.length <= 60), 400, 'Bad answers');
        return scoreRound(questions[i], entries, KNOWN_WORDS);
      });
      const total = summarise(marked);
      sql.finish.run(now(), total.score, total.correct, total.submitted, JSON.stringify(marked.map((r) => r.log)), attempt.id);
      return board(day, player.id);
    },

    'POST /api/name': ({ body }) => {
      const name = cleanName(body.name);
      need(longEnough(name), 400, 'Names need at least 2 letters or numbers');
      need(!isRude(body.name) && !isRude(name), 400, 'That name isn’t allowed on the leaderboard. Please pick another.');
      // Before signing in, so someone who hasn't played yet hears about it too.
      need(isFree(String(body.playerId), name), 409, 'Someone already has that name. Please pick another.');
      setName(signIn(body, false).id, name);
      return { name };
    },

    'POST /api/report': ({ body }) => {
      const question = byId.get(body.questionId);
      const answer = String(body.answer ?? '').trim().slice(0, 60);
      const key = toKey(answer);
      need(question && key, 400, 'Tell us which answer is missing');
      if (checkAnswer(question, answer, [], KNOWN_WORDS).status === 'accepted') return { status: 'already-accepted' };
      sql.report.run(question.id, answer, key, String(body.note ?? '').trim().slice(0, 200), now(), now());
      return { status: 'saved' };
    },
  };
}
