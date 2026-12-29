// The skill rating: how well someone plays, not how much they play.
//
// Each finished set of seven rounds is marked from 0 to 1000:
//   50%  points per round
//   20%  how rare the answers were
//   15%  top answers found (Jungle Jackpot)
//   15%  consistency: a similar score in every category, not one great round and six blanks
// A player's rating is the average of their last ten sets, so more games alone can't raise it.
// Until five sets are finished it is held down a little, because one lucky set proves less.
import { RANKS, RULES } from '../config.js';

const WINDOW = 10;
const SETTLED = 5;
const clamp = (n) => Math.max(0, Math.min(1, n));

export function gameRating(rounds) {
  const total = rounds.reduce((sum, r) => sum + r.score, 0);
  const average = total / RULES.rounds;
  if (!average) return 0;
  const answers = rounds.flatMap((r) => r.found);
  const plain = answers.filter((a) => !a.gem);
  const gems = answers.length - plain.length;
  const typical = plain.length ? plain.reduce((sum, a) => sum + a.points, 0) / plain.length : 100;

  const points = 1 - Math.exp(-average / 1100);
  const rarity = clamp((typical - 100) / 100) * clamp(answers.length / 14);
  const gem = clamp(gems / 4);
  const even = (rounds.reduce((sum, r) => sum + Math.min(r.score, average), 0) / total) * clamp(average / 600);
  return Math.round(1000 * (0.5 * points + 0.2 * rarity + 0.15 * gem + 0.15 * even));
}

/** @param {number[]} ratings one per finished set, oldest first */
export function skillFrom(ratings) {
  const recent = ratings.slice(-WINDOW);
  if (!recent.length) return 0;
  const average = recent.reduce((a, b) => a + b, 0) / recent.length;
  return Math.round(average * (0.5 + 0.1 * Math.min(SETTLED, ratings.length)));
}

export function rankFor(skill) {
  const index = RANKS.findLastIndex((r) => skill >= r.from);
  const next = RANKS[index + 1] ?? null;
  return {
    index,
    name: RANKS[index].name,
    next,
    progress: next ? (skill - RANKS[index].from) / (next.from - RANKS[index].from) : 1,
  };
}

export const setsToSettle = (count) => Math.max(0, SETTLED - count);
