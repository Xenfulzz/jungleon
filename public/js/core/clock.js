import { RULES } from '../config.js';

export const ROUND_MS = RULES.introMs + RULES.roundMs;
/** The shortest time a full challenge can take. Reading answers between rounds adds to it. */
export const TOTAL_MS = ROUND_MS * RULES.rounds;

/**
 * Where a round is, worked out only from how long ago it began. Once a round has
 * started nothing pauses it, so refreshing or leaving can't win back time.
 */
export function roundAt(elapsed) {
  const t = Math.max(0, elapsed);
  if (t < RULES.introMs) return { phase: 'intro', left: RULES.introMs - t };
  if (t < ROUND_MS) return { phase: 'play', left: ROUND_MS - t };
  return { phase: 'over', left: 0 };
}
