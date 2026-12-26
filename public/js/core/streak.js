/** Consecutive completed days ending today, or yesterday if today isn't played yet. */
export function currentStreak(days, today) {
  const done = new Set(days);
  let day = done.has(today) ? today : today - 1;
  let length = 0;
  while (done.has(day)) { length++; day--; }
  return length;
}

export function longestStreak(days) {
  const done = new Set(days);
  let best = 0;
  for (const day of done) {
    if (done.has(day - 1)) continue; // only count from the first day of each run
    let length = 1;
    while (done.has(day + length)) length++;
    best = Math.max(best, length);
  }
  return best;
}
