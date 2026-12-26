// Looks up answers on Wikidata: item id, description, and how many language editions of
// Wikipedia have an article about it (a good measure of how widely known something is).
// Three queries at a time (Wikidata allows five), a few hundred titles each. Cached in tools/cache/wikidata.json,
// so running it again only looks up new answers.   node tools/fetch-wikidata.mjs
import fs from 'node:fs';
import { BANK } from '../public/js/data/index.js';
import { hintsFor } from './wiki-hints.mjs';

const FILE = new URL('./cache/wikidata.json', import.meta.url);
fs.mkdirSync(new URL('./cache/', import.meta.url), { recursive: true });
const cache = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
const titles = [...new Set(BANK.flatMap((q) => q.answers.flatMap((a) => hintsFor(q, a))))].filter((t) => !(t in cache) && !/["\\]/.test(t));
const SIZE = 700;
console.log(titles.length, 'titles,', Math.ceil(titles.length / SIZE), 'queries');

const queue = [];
for (let i = 0; i < titles.length; i += SIZE) queue.push(titles.slice(i, i + SIZE));
let fails = 0;
let finished = 0;
async function worker() {
 while (queue.length && fails < 6) {
  const batch = queue.shift();
  const query = `SELECT ?name ?item ?links ?desc WHERE {
    VALUES ?name { ${batch.map((t) => JSON.stringify(t) + '@en').join(' ')} }
    ?article schema:name ?name ; schema:isPartOf <https://en.wikipedia.org/> ; schema:about ?item .
    ?item wikibase:sitelinks ?links .
    OPTIONAL { ?item schema:description ?desc FILTER(LANG(?desc) = "en") } }`;
  const started = Date.now();
  const res = await fetch('https://query.wikidata.org/sparql', {
    method: 'POST', body: new URLSearchParams({ query }), signal: AbortSignal.timeout(60_000),
    headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'trivia-rarity-script/1.0 (node fetch)' },
  }).catch((e) => ({ ok: false, status: e.name }));
  if (!res.ok) {
    const wait = Number(res.headers?.get('retry-after')) || 5;
    console.log('status', res.status, 'waiting', wait, 's');
    fails++;
    queue.push(batch);
    await new Promise((r) => setTimeout(r, wait * 1000));
    continue;
  }
  const { results } = await res.json();
  for (const t of batch) cache[t] = 0;
  for (const b of results.bindings) cache[b.name.value] = [Number(b.links.value), b.item.value.split('/').pop(), b.desc?.value ?? ''];
  fs.writeFileSync(FILE, JSON.stringify(cache));
  finished += batch.length;
  console.log(finished, 'done', results.bindings.length, 'found', Date.now() - started, 'ms');
 }
}
await Promise.all([worker(), worker(), worker()]);
console.log(queue.length ? 'stopped early, run again to continue' : 'complete');
