// Parties: up to eight people playing the same categories at the same time.
// Everything lives in memory, so nothing about a party is saved, and restarting the server ends them all.
// Browsers ask for news about once a second. The server runs the clock and marks every answer.
import { randomInt } from 'node:crypto';
import { RULES } from '../public/js/config.js';
import { cleanAvatar } from '../public/js/core/avatars.js';
import { ROUND_MS } from '../public/js/core/clock.js';
import { dayNumber, pickSet, questionsForDay } from '../public/js/core/daily.js';
import { applyEntry, scoreRound } from '../public/js/core/scoring.js';
import { BANK, KNOWN_WORDS, byId } from '../public/js/data/index.js';
import { cleanName, isRude, nameKey } from './names.js';

export const PARTY = {
  players: 8, lobbies: 500,
  reviewMs: 20_000, // reading time between rounds, unless the host moves on
  graceMs: 2_500, // the last words typed may arrive this late
  awayMs: 8_000, hostAwayMs: 25_000, goneMs: 90_000,
};
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L or O, which are easy to mix up

export const ADJECTIVES = 'Swift Mossy Sunny Misty Brave Sleepy Lucky Clever Rainy Jolly Quiet Leafy Speedy Dizzy Bouncy Wild Fuzzy Cosmic Muddy Zippy'.split(' ');
export const ANIMALS = 'Monkey Parrot Frog Toucan Sloth Gecko Tapir Jaguar Lemur Beetle Macaw Iguana Otter Panda Tiger Koala Bat Newt'.split(' ');
const any = (list) => list[randomInt(list.length)];

export function partyRoutes({ need, ID, hashOf, isFree, ownsPlayer, now }) {
  const parties = new Map();

  // ---------- Who's here ----------
  const keyOf = (body) => { need(ID.test(body.secret), 400, 'Missing player details'); return hashOf(body.secret); };
  const quietFor = (member) => now() - member.seen;
  const memberOf = (party, key) => [...party.members.values()].find((m) => m.key === key);

  function remove(party, member) {
    party.members.delete(member.id);
    if (!party.members.size) parties.delete(party.code);
    else if (party.host === member.id) passHost(party);
  }
  const passHost = (party) => {
    const next = [...party.members.values()].sort((a, b) => (quietFor(a) > PARTY.awayMs) - (quietFor(b) > PARTY.awayMs) || a.id - b.id)[0];
    party.host = next.id;
  };

  /** Brings a party up to date with the clock. Runs whenever anyone looks at it. */
  function tick(party) {
    for (const m of [...party.members.values()]) if (quietFor(m) > PARTY.goneMs) remove(party, m);
    if (!party.members.size) return;
    if (quietFor(party.members.get(party.host)) > PARTY.hostAwayMs) passHost(party);
    if (party.state === 'playing' && now() - party.roundStart >= ROUND_MS + PARTY.reviewMs) nextRound(party);
  }
  const tickAll = () => { for (const party of [...parties.values()]) tick(party); };

  function find(body) {
    const party = parties.get(String(body.code ?? '').toUpperCase());
    if (party) tick(party);
    need(party && parties.has(party.code), 404, 'That party has ended, or the code isn’t right.');
    return party;
  }
  function enter(body) {
    const party = find(body);
    const key = keyOf(body);
    need(!party.kicked.has(key), 403, 'The host removed you from this party.');
    const member = memberOf(party, key);
    need(member, 410, 'You’re no longer in this party.');
    member.seen = now();
    return { party, member };
  }
  function asHost(body) {
    const found = enter(body);
    need(found.party.host === found.member.id, 403, 'Only the host can do that.');
    return found;
  }

  // ---------- Names ----------
  const inUse = (party, name, except) => [...party.members.values()].some((m) => m !== except && nameKey(m.name) === nameKey(name));
  /** Why a name can't be used, or nothing if it can. Leaderboard names belong to their players here too. */
  function problemWith(party, body, name, member) {
    if (nameKey(name).length < 2) return 'Names need at least 2 letters or numbers.';
    if (isRude(body.name) || isRude(name)) return 'That name isn’t allowed. Please pick another.';
    if (inUse(party, name, member)) return 'Someone in this party already has that name.';
    if (!isFree(ownsPlayer(body) ? body.playerId : '', name)) return 'That name belongs to another player. Please pick another.';
    return null;
  }
  function randomName(party) {
    for (let i = 0; i < 200; i++) {
      const name = `${any(ADJECTIVES)} ${any(ANIMALS)}`;
      if (!inUse(party, name) && isFree('', name)) return name;
    }
    return `Player ${randomInt(1000, 9999)}`;
  }

  function join(party, body) {
    const key = keyOf(body);
    const known = memberOf(party, key);
    if (known) { known.seen = now(); return known; } // back after a refresh
    need(!party.kicked.has(key), 403, 'The host removed you from this party.');
    need(party.members.size < PARTY.players, 409, 'That party is full.');
    for (const other of [...parties.values()]) { // one party at a time
      const here = other !== party && memberOf(other, key);
      if (here) remove(other, here);
    }
    const name = cleanName(body.name);
    const member = {
      id: ++party.lastId, key, seen: now(), avatar: cleanAvatar(body.avatar), wins: 0, score: 0, round: null, taken: 0,
      name: name && !problemWith(party, body, name) ? name : randomName(party),
      waiting: party.state !== 'lobby', // joined halfway: plays from the next game
    };
    party.members.set(member.id, member);
    return member;
  }

  // ---------- The game ----------
  function begin(party) {
    const today = dayNumber(now());
    const held = new Set(); // today's and the coming days' categories stay a surprise
    for (let day = today; day <= today + RULES.heldBackDays; day++) questionsForDay(BANK, day).forEach((q) => held.add(q.id));
    const open = BANK.filter((q) => !held.has(q.id));
    const random = () => randomInt(2 ** 32) / 2 ** 32;
    party.ids = pickSet(random, open.filter((q) => !party.recent.includes(q.id)), open).map((q) => q.id);
    party.recent = [...party.recent, ...party.ids].slice(-70);
    party.state = 'playing';
    party.game++;
    party.index = -1;
    for (const m of party.members.values()) Object.assign(m, { score: 0, waiting: false, round: null });
    nextRound(party);
  }
  const players = (party) => [...party.members.values()].filter((m) => !m.waiting);

  function nextRound(party) {
    for (const m of players(party)) m.score += m.round?.score ?? 0;
    if (party.index === RULES.rounds - 1) {
      party.state = 'done';
      const best = Math.max(...players(party).map((m) => m.score));
      if (best > 0 && players(party).length > 1) for (const m of players(party)) if (m.score === best) m.wins++;
      for (const m of players(party)) m.round = null;
      return;
    }
    party.index++;
    party.roundStart = now();
    for (const m of players(party)) { m.round = scoreRound(byId.get(party.ids[party.index]), [], KNOWN_WORDS); m.taken = 0; }
  }

  /** Marks whatever is new in a player's list of answers for this round. */
  function mark(party, member, { game, index, entries }) {
    if (party.state !== 'playing' || !member.round || game !== party.game || index !== party.index) return;
    const time = now() - party.roundStart;
    if (time < RULES.introMs || time > ROUND_MS + PARTY.graceMs) return;
    need(Array.isArray(entries) && entries.length <= 120 && entries.every((e) => typeof e === 'string' && e.length <= 60), 400, 'Bad answers');
    for (const text of entries.slice(member.taken)) applyEntry(member.round, byId.get(party.ids[index]), text, KNOWN_WORDS);
    member.taken = Math.max(member.taken, entries.length);
  }

  const view = (party, member) => ({
    code: party.code, open: party.open, state: party.state, game: party.game, max: PARTY.players, you: member.id, host: party.host,
    members: [...party.members.values()].map((m) => ({
      id: m.id, name: m.name, avatar: m.avatar, wins: m.wins, waiting: m.waiting, away: quietFor(m) > PARTY.awayMs,
      score: m.score + (m.round?.score ?? 0), round: m.round?.score ?? 0, found: m.round?.found.length ?? 0,
    })),
    // Only the category being played, so nobody can look ahead
    ...(party.state === 'playing' && { index: party.index, question: party.ids[party.index], elapsed: now() - party.roundStart, reviewMs: PARTY.reviewMs }),
  });

  return {
    'GET /api/party/list': () => {
      tickAll();
      const canJoin = (p) => p.members.size < PARTY.players;
      return {
        max: PARTY.players,
        parties: [...parties.values()].filter((p) => p.open && [...p.members.values()].some((m) => quietFor(m) <= PARTY.awayMs)) // somebody's really there
         
          .sort((a, b) => canJoin(b) - canJoin(a) || b.members.size - a.members.size || a.created - b.created).slice(0, 30)
          .map((p) => ({ code: p.code, host: p.members.get(p.host).name, avatars: [...p.members.values()].map((m) => m.avatar), players: p.members.size, playing: p.state === 'playing' })),
      };
    },

    'POST /api/party/create': ({ body }) => {
      keyOf(body);
      tickAll();
      need(parties.size < PARTY.lobbies, 503, 'There are too many parties right now. Please try again soon.');
      let code;
      do code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (parties.has(code) || isRude(code));
      const party = { code, open: body.open !== false, state: 'lobby', game: 0, members: new Map(), lastId: 0, kicked: new Set(), recent: [], created: now() };
      const member = join(party, body);
      party.host = member.id;
      parties.set(code, party);
      return view(party, member);
    },

    'POST /api/party/join': ({ body }) => {
      const party = find(body);
      return view(party, join(party, body));
    },

    'POST /api/party/poll': ({ body }) => {
      const { party, member } = enter(body);
      if (body.answers) mark(party, member, body.answers);
      return view(party, member);
    },

    'POST /api/party/me': ({ body }) => {
      const { party, member } = enter(body);
      if (body.name !== undefined) {
        need(party.state !== 'playing' || member.waiting, 409, 'You can change your name when the game ends.');
        const name = cleanName(body.name);
        const problem = problemWith(party, body, name, member);
        need(!problem, 409, problem);
        member.name = name;
      }
      if (body.avatar !== undefined) member.avatar = cleanAvatar(body.avatar);
      return view(party, member);
    },

    'POST /api/party/open': ({ body }) => {
      const { party, member } = asHost(body);
      party.open = body.open === true;
      return view(party, member);
    },

    'POST /api/party/kick': ({ body }) => {
      const { party, member } = asHost(body);
      const target = party.members.get(body.member);
      need(target && target !== member, 404, 'They’ve already left.');
      party.kicked.add(target.key);
      remove(party, target);
      return view(party, member);
    },

    'POST /api/party/start': ({ body }) => {
      const { party, member } = asHost(body);
      need(party.state !== 'playing', 409, 'The game has already started.');
      need([...party.members.values()].filter((m) => quietFor(m) <= PARTY.awayMs).length > 1, 409, 'You need at least one more player.');
      begin(party);
      return view(party, member);
    },

    'POST /api/party/next': ({ body }) => {
      const { party, member } = asHost(body);
      // The round it was pressed for, so two quick presses can't skip a category
      if (party.state === 'playing' && body.index === party.index && now() - party.roundStart >= ROUND_MS + PARTY.graceMs) nextRound(party);
      return view(party, member);
    },

    'POST /api/party/leave': ({ body }) => {
      const party = parties.get(String(body.code ?? '').toUpperCase());
      const member = party && memberOf(party, keyOf(body));
      if (member) remove(party, member);
      return { ok: true };
    },
  };
}
