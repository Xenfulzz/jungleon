// Reads the plain-text question format used in ./questions/*.js
//
//   @id | E | The prompt the player sees | ignore=river lake | ref=Where to check | asof=2026-10
//   common answer = alias = alias, another answer // uncommon answers // rare answers
//
// Add spelling=strict to turn off typo help (used when the spelling is the puzzle).
// E / M / H is the difficulty. "//" separates the three rarity tiers (100 / 150 / 200 points).
export function parseQuestions(subject, text, defaults = {}) {
  return text.trim().split(/^@/m).filter((b) => b.trim()).map((block) => {
    const [head, ...body] = block.split('\n');
    const [id, level, prompt, ...options] = head.split('|').map((s) => s.trim());
    const opts = { ...defaults, ...Object.fromEntries(options.filter(Boolean).map((o) => o.split(/=(.*)/s).slice(0, 2))) };
    const answers = body.join(' ').split('//').flatMap((tier, i) =>
      tier.split(',').map((s) => s.trim()).filter(Boolean).map((item) => {
        const [name, ...aliases] = item.split('=').map((s) => s.trim());
        return { name, aliases, tier: i };
      }));
    return makeQuestion({ id, subject, level, prompt, answers, ignore: opts.ignore?.split(' '), ref: opts.ref, asOf: opts.asof, spelling: opts.spelling });
  });
}

export function makeQuestion({ id, subject, level, prompt, answers, ignore = [], ref = 'Curated list', asOf = '2026-12', spelling = 'normal' }) {
  return { id, subject, level, prompt, answers, ignore, ref, asOf, spelling };
}
