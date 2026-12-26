// Turns the saved games into the numbers on the statistics page.
import { RULES } from '../config.js';
import { gameRating, skillFrom } from './rating.js';
import { currentStreak, longestStreak } from './streak.js';

const mean = (list) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0);

/**
 * @param {object} state the saved data
 * @param {object[]} games finished daily and Unlimited sets, oldest first
 * @param {Map} byId questions, for their subjects
 */
export function statistics(state, games, today, byId) {
  const daily = Object.values(state.results);
  const { sets, older } = state.unlimited;
  const scores = daily.map((g) => g.score);
  const setScores = sets.map((g) => g.score);
  const setCount = sets.length + older.games;
  const setTotal = setScores.reduce((a, b) => a + b, 0) + older.score;
  const total = scores.reduce((a, b) => a + b, 0) + setTotal;
  const count = scores.length + setCount;
  const days = daily.map((g) => g.day);

  const subjects = {};
  const rare = new Map();
  for (const game of games) for (const round of game.rounds) {
    const subject = byId.get(round.id)?.subject;
    if (subject) (subjects[subject] ??= []).push(round.score);
    for (const a of round.found) if (a.points === RULES.levels.at(-1).points && !a.gem) rare.set(a.name, { name: a.name, prompt: round.prompt });
  }
  const ratings = games.map((g) => gameRating(g.rounds));
  return {
    played: count,
    highest: Math.max(0, ...scores, ...setScores, older.best),
    average: count ? Math.round(total / count) : 0,
    daily: { played: scores.length, highest: Math.max(0, ...scores), average: mean(scores) },
    unlimited: { played: setCount, highest: Math.max(0, ...setScores, older.best), average: setCount ? Math.round(setTotal / setCount) : 0 },
    streak: currentStreak(days, today),
    longest: longestStreak(days),
    gems: Object.keys(state.gems).length,
    rare: [...rare.values()].reverse(),
    subjects: Object.entries(subjects).map(([id, list]) => ({ id, average: mean(list), rounds: list.length })).sort((a, b) => b.average - a.average),
    ratings: ratings.slice(-10),
    rated: ratings.length,
    skill: skillFrom(ratings),
  };
}
