// Which Wikipedia titles to try for an answer, most specific first.
// "Cars" in a film question should mean the film, not the vehicle.
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const BY_QUESTION = {
  'ent-disney': ['film'], 'ent-pixar': ['film'], 'ent-nolan': ['film'], 'ent-spielberg': ['film'], 'ent-tarantino': ['film'],
  'ent-bond-films': ['film'], 'ent-talking-animals': ['film'], 'ent-musicals': ['musical'], 'ent-long-tv': ['TV series'],
  'ent-one-word-names': ['musician', 'singer', 'rapper'], 'ent-boy-bands': ['band', 'group'], 'ent-colour-bands': ['band'],
  'ent-beatles': ['The Beatles song', 'song'], 'ent-albums': ['album', 'Taylor Swift album', 'Coldplay album'],
  'ent-game-franchises': ['series', 'video game series', 'video game'], 'ent-harry-potter': ['Harry Potter'],
  'ent-star-wars': ['Star Wars'], 'ent-marvel': ['Marvel Comics', 'character'], 'ent-dc': ['DC Comics', 'character'],
  'ent-simpsons': ['The Simpsons'], 'ent-board-games': ['game', 'board game'], 'ent-shakespeare': ['play'],
  'ent-classic-novels': ['novel'], 'ent-pokemon-1': ['Pokémon'], 'ent-nintendo': ['character'],
  'geo-us-state-capitals': [], 'geo-seas': ['Sea'], 'geo-deserts': ['Desert'], 'sci-elements': ['element'],
  'sci-planets': ['planet', 'dwarf planet'], 'sci-moons': ['moon'], 'sci-constellations': ['constellation'],
  'sci-programming': ['programming language'], 'sci-space-missions': ['spacecraft'], 'sci-browsers-os': ['web browser', 'operating system'],
  'his-greek-gods': ['mythology'], 'his-roman-gods': ['mythology', 'god'], 'his-egypt-gods': ['god'], 'his-emperors': ['emperor'],
  'his-monarchs': ['of England'], 'his-inventors': ['inventor'], 'gen-bible-books': ['Bible'], 'gen-currencies': ['currency'],
  'gen-greek': ['letter'], 'gen-knots': ['knot'], 'gen-colours': ['color'], 'gen-card-games': ['card game'],
  'gen-languages': ['language'], 'gen-religions': ['religion'], 'sp-real-madrid': ['footballer'], 'sp-f1-teams': ['Formula One'],
  'sp-football-stadiums': ['stadium'], 'sp-test-cricket': [], 'food-pasta': ['pasta'], 'food-french-cheese': ['cheese'],
  'food-fish': ['fish'], 'food-cocktails': ['cocktail'], 'nat-dog-breeds': ['dog', 'dog breed'], 'nat-snakes': ['snake'],
  'sci-gemstones': ['mineral', 'gemstone'], 'sci-clouds': ['cloud'], 'br-toys': ['toy'], 'br-crisps': ['snack'],
  'br-soft-drinks': ['drink', 'soft drink'], 'br-social': ['app', 'service'], 'br-streaming': ['streaming service'],
  'br-chocolate-makers': ['company'], 'food-chocolate-bars': ['chocolate bar', 'confectionery'], 'br-airlines': ['airline'],
};
const WORD_PATTERNS = {
  'geo-seas': (n) => `${n} Sea`, 'geo-deserts': (n) => `${n} Desert`, 'geo-tube': (n) => `${n} line`, 'his-castles': (n) => `${n} Castle`,
  'his-ww2-battles': (n) => `Battle of ${n}`, 'his-british-battles': (n) => `Battle of ${n}`, 'nat-sharks': (n) => `${n} shark`,
  'food-french-cheese': (n) => `${n} cheese`, 'his-monarchs': (n) => `${n} of England`, 'nat-snakes': (n) => `${n} snake`,
  'food-soup': (n) => `${n} soup`, 'br-airlines': (n) => `${n} Airlines`, 'gen-bible-books': (n) => `Book of ${n}`,
};

/** Wikipedia only measures things with their own article, so everyday phrases use word frequency instead. */
export const usesWiki = (q) => q.subject !== 'objects' && q.spelling !== 'strict'
  && !/^gen-(q|double|words|rhyme|park|party|hair|uniform|money|superst|sevens|occupations)/.test(q.id);

export function hintsFor(q, a) {
  if (!usesWiki(q)) return [];
  const bare = a.name.replace(/^the /i, '');
  const list = [];
  if (WORD_PATTERNS[q.id]) list.push(WORD_PATTERNS[q.id](bare));
  for (const h of BY_QUESTION[q.id] ?? (q.subject === 'brands' ? ['company', 'brand'] : [])) list.push(`${a.name} (${h})`);
  list.push(a.name);
  if (a.aliases[0]?.length > a.name.length) list.push(a.aliases[0]);
  return [...new Set(list.map(cap))];
}
