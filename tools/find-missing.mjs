// Asks Wikidata for well-known members of a category and prints any we don't accept.
// A person still decides what to add.   node tools/find-missing.mjs [question-id ...]
import { BANK, KNOWN_WORDS } from '../public/js/data/index.js';
import { checkAnswer } from '../public/js/core/validate.js';

const isA = (cls, links = 20) => `?x wdt:P31 wd:${cls}. ?x wikibase:sitelinks ?n. FILTER(?n >= ${links})`;
const kindOf = (cls, links = 20) => `{?x wdt:P31 wd:${cls}} UNION {?x wdt:P279 wd:${cls}} ?x wikibase:sitelinks ?n. FILTER(?n >= ${links})`;
const directed = (id) => `?x wdt:P57 wd:${id}; wdt:P31 wd:Q11424; wikibase:sitelinks ?n. FILTER(?n >= 25)`;
const CHECKS = {
  'ent-nolan': directed('Q25191'), 'ent-spielberg': directed('Q8877'), 'ent-tarantino': directed('Q3772'),
  'his-us-presidents': `?x p:P39/ps:P39 wd:Q11696; wdt:P31 wd:Q5; wikibase:sitelinks ?n. FILTER(?n >= 90)`,
  'his-uk-pms': `?x p:P39 ?s. ?s ps:P39 wd:Q14211; pq:P580 ?d. FILTER(YEAR(?d) >= 1895) ?x wikibase:sitelinks ?n.`,
  'geo-eu': `?x p:P463 ?s. ?s ps:P463 wd:Q458. FILTER NOT EXISTS {?s pq:P582 ?e} ?x wdt:P31 wd:Q3624078; wikibase:sitelinks ?n.`,
  'sci-constellations': isA('Q8928', 40), 'sci-moons': isA('Q2537', 45),
  'sp-nba': `?x wdt:P118 wd:Q155223; wikibase:sitelinks ?n. FILTER(?n >= 30)`, 'sp-nfl': `?x wdt:P118 wd:Q1215884; wikibase:sitelinks ?n. FILTER(?n >= 30)`,
  'ent-pixar': `?x wdt:P272 wd:Q127552; wdt:P31 wd:Q29168811; wikibase:sitelinks ?n. FILTER(?n >= 30)`,
  'ent-shakespeare': `?x wdt:P50 wd:Q692; wdt:P31/wdt:P279* wd:Q7725634; wdt:P7937 wd:Q25379; wikibase:sitelinks ?n.`,
  'nat-dog-breeds': isA('Q39367', 32), 'food-cocktails': kindOf('Q134768', 16), 'food-pasta': kindOf('Q178', 16),
  'food-french-cheese': `{?x wdt:P31 wd:Q10943} UNION {?x wdt:P279 wd:Q10943} ?x wdt:P495 wd:Q142; wikibase:sitelinks ?n. FILTER(?n >= 14)`,
  'food-fish': `{?x wdt:P279 wd:Q600396} UNION {?x wdt:P31 wd:Q600396} ?x wikibase:sitelinks ?n. FILTER(?n >= 20)`,
  'gen-currencies': `?x wdt:P31 wd:Q8142; wikibase:sitelinks ?n. ?c wdt:P38 ?x; wdt:P31 wd:Q3624078. FILTER(?n >= 30)`,
  'sci-si-units': isA('Q208469', 40), 'sci-programming': isA('Q9143', 45), 'geo-deserts': isA('Q8514', 40),
  'geo-mountain-ranges': isA('Q46831', 60), 'geo-seas': isA('Q165', 45), 'ent-bond-films': `?x wdt:P179 wd:Q2484680; wikibase:sitelinks ?n.`,
  'nat-dinosaurs': `?x wdt:P31 wd:Q23038290; wikibase:sitelinks ?n. FILTER(?n >= 45) ?x wdt:P171* wd:Q430`,
  'ent-board-games': isA('Q131436', 28), 'ent-music-genres': isA('Q188451', 55), 'gen-card-games': isA('Q142714', 22),
  'sci-gemstones': kindOf('Q83437', 25), 'br-social': isA('Q3220391', 40), 'his-emperors': `?x p:P39/ps:P39 wd:Q842606; wikibase:sitelinks ?n. FILTER(?n >= 60)`,
  'gen-instruments': isA('Q34379', 45), 'ent-dance': isA('Q107357104', 30), 'nat-flowers': `?x wdt:P31 wd:Q4886; wikibase:sitelinks ?n. FILTER(?n > 40)`,
  'his-1960-africa': `?x wdt:P31 wd:Q3624078; wdt:P30 wd:Q15; wdt:P571 ?d; wikibase:sitelinks ?n. FILTER(YEAR(?d) = 1960)`,
};

const only = process.argv.slice(2);
const queue = Object.entries(CHECKS).filter(([id]) => !only.length || only.includes(id));
const stop = Date.now() + 55_000;
async function worker() {
  while (queue.length && Date.now() < stop) {
    const [id, where] = queue.shift();
    const q = BANK.find((b) => b.id === id);
    const query = `SELECT DISTINCT ?x ?n ?label WHERE { ${where} ?x rdfs:label ?label. FILTER(LANG(?label) = "en") } ORDER BY DESC(?n) LIMIT 400`;
    const res = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST', body: new URLSearchParams({ query }), signal: AbortSignal.timeout(20_000),
      headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'trivia-rarity-script/1.0 (node fetch)' },
    }).catch(() => null);
    if (!res?.ok) { console.log(`${id}: no result (${res?.status ?? 'timeout'})`); continue; }
    const rows = (await res.json()).results.bindings.map((b) => b.label.value);
    const missing = rows.filter((r) => checkAnswer(q, r, [], KNOWN_WORDS).status !== 'accepted');
    console.log(`${id}: ${rows.length - missing.length}/${rows.length} accepted${missing.length ? ' | ' + missing.slice(0, 40).join(', ') : ''}`);
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
if (queue.length) console.log('not checked:', queue.map(([id]) => id).join(', '));
