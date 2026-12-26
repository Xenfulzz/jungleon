// Combining progress from several devices. Used by the browser and the server.
// Combining the same things twice, or in a different order, gives the same answer.
export const KEEP_SETS = 200;
const when = (x) => x.at ?? x.finishedAt ?? 0;
const ID = /^[a-z0-9][a-z0-9-]{0,60}$/i;
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const isCount = (x) => Number.isFinite(x) && x >= 0;

export const emptyProgress = () => ({ results: {}, gems: {}, bests: {}, bestSkill: 0, unlimited: { sets: [], older: { games: 0, score: 0, best: 0, until: 0 }, bestRun: null } });

/** The oldest sets become totals, so saves don't grow for ever. */
export function rollUp(u) {
  while (u.sets.length > KEEP_SETS) {
    const old = u.sets.shift();
    u.older = { games: u.older.games + 1, score: u.older.score + old.score, best: Math.max(u.older.best, old.score), until: when(old) };
  }
  return u;
}

/** The parts of a save that belong to an account. With `since`, only what has changed. */
export function progressOf(save, since = 0) {
  const fresh = (all, time) => Object.fromEntries(Object.entries(all).filter(([, x]) => time(x) >= since));
  return {
    results: fresh(save.results, when), gems: fresh(save.gems, (t) => t), bests: fresh(save.bests, when), bestSkill: save.bestSkill,
    unlimited: { sets: save.unlimited.sets.filter((x) => when(x) >= since), older: save.unlimited.older, bestRun: save.unlimited.bestRun },
  };
}

function mergeKeys(a, b, pick) {
  const out = { ...a };
  for (const [key, value] of Object.entries(b)) out[key] = Object.hasOwn(out, key) ? pick(out[key], value) : value;
  return out;
}

export function mergeProgress(a, b) {
  // A daily counts once: the first one finished. The same one twice: prefer the copy already on the leaderboard.
  const first = (x, y) => (when(x) !== when(y) ? (when(x) < when(y) ? x : y) : (y.online === 'yes' ? y : x));
  const [ua, ub] = [a.unlimited, b.unlimited];
  const older = (ub.older.games > ua.older.games ? ub : ua).older;
  const sets = new Map([...ua.sets, ...ub.sets].filter((x) => when(x) > (older.until ?? 0)).map((x) => [when(x), x]));
  return {
    results: mergeKeys(a.results, b.results, first),
    gems: mergeKeys(a.gems, b.gems, Math.min),
    bests: mergeKeys(a.bests, b.bests, (x, y) => (y.score > x.score || (y.score === x.score && when(y) < when(x)) ? y : x)),
    bestSkill: Math.max(a.bestSkill, b.bestSkill),
    unlimited: rollUp({
      sets: [...sets.values()].sort((x, y) => when(x) - when(y)), older,
      bestRun: (ub.bestRun?.score ?? -1) > (ua.bestRun?.score ?? -1) ? ub.bestRun : ua.bestRun,
    }),
  };
}

/** Keeps only what looks like real progress, so a broken or tampered save can't be stored. */
export function checkProgress(raw) {
  const out = emptyProgress();
  if (!isObject(raw)) return out;
  const entries = (x) => (isObject(x) ? Object.entries(x).filter(([key]) => ID.test(key)).slice(0, 5000) : []);
  const isGame = (g) => isObject(g) && when(g) > 0 && isCount(g.score) && Array.isArray(g.rounds) && g.rounds.length <= 7 && g.rounds.every((r) => isObject(r)
    && typeof r.id === 'string' && isCount(r.score) && Array.isArray(r.found) && r.found.every((f) => isObject(f) && typeof f.name === 'string') && Array.isArray(r.missed))
    && JSON.stringify(g).length < 60_000;
  for (const [day, g] of entries(raw.results)) if (/^\d{1,6}$/.test(day) && isGame(g)) out.results[day] = g;
  for (const [id, at] of entries(raw.gems)) if (isCount(at)) out.gems[id] = at;
  for (const [id, b] of entries(raw.bests)) if (isObject(b) && isCount(b.score) && isCount(b.at)) out.bests[id] = { score: b.score, at: b.at };
  if (isCount(raw.bestSkill)) out.bestSkill = Math.min(1000, raw.bestSkill);
  const u = isObject(raw.unlimited) ? raw.unlimited : {};
  if (Array.isArray(u.sets)) out.unlimited.sets = u.sets.slice(-KEEP_SETS).filter(isGame);
  if (isObject(u.older) && ['games', 'score', 'best'].every((k) => isCount(u.older[k]))) out.unlimited.older = { games: u.older.games, score: u.older.score, best: u.older.best, until: isCount(u.older.until) ? u.older.until : 0 };
  if (isObject(u.bestRun) && isCount(u.bestRun.score)) out.unlimited.bestRun = { score: u.bestRun.score, rounds: Number(u.bestRun.rounds) || 0, sets: Number(u.bestRun.sets) || 0 };
  return out;
}
