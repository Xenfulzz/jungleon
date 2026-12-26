import { RULES } from '../config.js';
import { checkAnswer } from './validate.js';

export const pointsFor = (answer) => (answer.gem ? RULES.gemPoints : RULES.levels[answer.level].points);

/** Replays everything typed in a round. Used by the browser and by the server. */
export function scoreRound(question, entries, knownWords) {
  const round = { questionId: question.id, found: [], log: [], score: 0, submitted: 0 };
  for (const text of entries) applyEntry(round, question, text, knownWords);
  return round;
}

export function applyEntry(round, question, text, knownWords) {
  const result = checkAnswer(question, text, round.found, knownWords);
  if (result.status === 'empty') return result;
  round.submitted++;
  round.log.push(text);
  if (result.status === 'accepted') {
    round.found.push(result.index);
    result.points = pointsFor(question.answers[result.index]);
    round.score += result.points;
  }
  return result;
}

export function summarise(rounds) {
  const total = (pick) => rounds.reduce((sum, r) => sum + pick(r), 0);
  const correct = total((r) => r.found.length);
  const submitted = total((r) => r.submitted);
  const ranked = [...rounds.keys()].sort((a, b) => rounds[b].score - rounds[a].score);
  return {
    score: total((r) => r.score),
    correct,
    submitted,
    accuracy: submitted ? Math.round((correct / submitted) * 100) : 0,
    best: ranked[0],
    worst: ranked.at(-1),
  };
}
