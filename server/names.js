// Player names: tidying them, and keeping rude ones off the leaderboard.
// CONTENT WARNING: the lists below have to spell out swear words and slurs to block them.
//
// To block another word, add it to WORDS (whole words only, the safest choice) or to
// INSIDE (also caught in the middle of a longer word). If a harmless name is blocked,
// add it to ALLOWED. Then run `npm test`.
import { createHash } from 'node:crypto';

// Caught anywhere, even when split up with spaces or dots
const ALWAYS = 'fuck phuck nigger nigga faggot';

// Caught inside longer words too
const INSIDE = `shit cunt bitch whore slut penis vagina dildo porn pussy bollock bastard asshole arsehole
  retard hitler paedo pedophil blowjob handjob cocksuck dickhead bigdick mydick mycock bigcock wanker jizz rapist
  tranny masturbat cumshot motherf hentai niglet beaner whitepower wetback bukkake killyourself`;

// Caught only as a whole word, because they hide in innocent ones (class, peacock, torpedo, spicy)
const WORDS = `ass arse cock dick twat wank wanking tit titty titties cum cumming clit anal anus sex fag kike spic
  chink coon gook paki homo tard prick nazi rape raped raping raper pedo nonce spaz spastic piss pissed pissing
  bugger tosser minge milf boob ballsack nutsack bellend knobhead ballbag kkk kys fuk fuc fck fvck fuq fuker sht
  btch cnt ngger nggr stfu orgasm horny`;

// Harmless names that contain a blocked word. "|" stands for a space
const ALLOWED = `scunthorpe snigger therapist shiitake shitake matsushita penistone physiotherapist
  retardant octopussy pussycat pussy|cat pussywillow pussy|willow pornchai porntip
  blue|tit great|tit coal|tit marsh|tit willow|tit crested|tit bearded|tit`;

const list = (text) => text.trim().split(/\s+/);
const SWAPS = { 0: 'o', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g', '@': 'a', $: 's', '!': 'i', '€': 'e', '+': 't' };
// Letters from other alphabets that look like ours
const LOOKALIKES = Object.fromEntries(list(`аa еe оo рp сc хx уy кk тt мm нh вb іi ѕs ԁd ɡg αa εe οo ρp κk τt υu νv ιi ßs øo łl ıi`).map((pair) => [...pair]));

// In these patterns "|" marks a gap between words. Repeated letters are allowed: "fuuuck"
const letters = (word, gap) => [...word].map((c) => `${c}(?:${gap}${c})*`).join(gap);
const any = (words, make) => words.map(make).join('|');
const RUDE = new RegExp([
  any(list(ALWAYS), (w) => letters(w, '\\|?')),
  any(list(INSIDE), (w) => letters(w, '')),
  // Whole words, including ones split into pieces: "sh it", "d.i.c.k"
  `(?<=\\|)(?:${any([...list(WORDS), ...list(INSIDE)], (w) => letters(w, '\\|?'))})(?:s|head|face|hole|wad|wipe|hat)?(?=\\|)`,
].join('|'));
const FINE = new RegExp(`(?<=\\|)(?:${list(ALLOWED).map((w) => w.replaceAll('|', '\\|')).join('|')}|ana\\|l(?=\\|))`, 'g'); // "Ana L" is a real name

const plain = (text) => text.toLowerCase().replace(/./gu, (c) => LOOKALIKES[c] ?? c);

/** The different ways a name could be read, as lower-case words between "|" marks. */
function* readings(name) {
  const words = name.normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/(\p{Ll})(?=\p{Lu})/gu, '$1 '); // BigFern -> Big Fern
  yield plain(words).replace(/[^a-z]+/g, '|'); // numbers as gaps
  for (const one of ['i', 'l']) { // numbers and symbols as letters, but leave plain numbers alone
    yield plain(words).split(/[\s_.'-]+/)
      .map((w) => (/[a-z]/.test(w) ? w.replace(/[^a-z]/g, (c) => (c === '1' ? one : SWAPS[c] ?? '')) : w)).join('|');
  }
}

export function isRude(name) {
  if (/(?<!\d)1488(?!\d)/.test(name)) return true; // a neo-Nazi code
  for (const text of readings(String(name ?? '').slice(0, 60))) {
    if (RUDE.test(`|${text}|`.replace(/\|+/g, '|').replace(FINE, '#'))) return true;
  }
  return false;
}

export const cleanName = (name) => String(name ?? '').normalize('NFC')
  .replace(/[^\p{L}\p{N} _.'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);

/** Names that would look the same on the leaderboard share a key: "Fern", "FERN", "F.e r-n", "Férn". */
export const nameKey = (name) => plain(name.normalize('NFKD').replace(/\p{M}/gu, '')).replace(/[^\p{L}\p{N}]/gu, '');

/** The name for players who haven't chosen one, such as "Explorer 7C2E". */
export function defaultName(playerId) {
  const code = createHash('sha256').update(playerId).digest('hex').toUpperCase();
  for (let i = 0; i < 60; i += 4) {
    const name = 'Explorer ' + code.slice(i, i + 4);
    if (!isRude(name)) return name; // a random code can spell something by accident
  }
  return 'Explorer';
}

/** Checks and saves names, so that no two players ever have the same one. */
export function nameKeeper(db) {
  const owner = db.prepare('SELECT id FROM players WHERE name_key = ?');
  const save = db.prepare('UPDATE players SET name = ?, name_key = ? WHERE id = ?');
  const isOwn = (playerId, name) => nameKey(name) === nameKey(defaultName(playerId));
  const isFree = (playerId, name) => isOwn(playerId, name)
    || (!/^explorer[0-9a-f]{4}$/.test(nameKey(name)) // looks like the name given to someone else
      && (owner.get(nameKey(name))?.id ?? playerId) === playerId);
  /** Returns false, and changes nothing, if someone else has the name. */
  const setName = (playerId, name) => {
    if (!isFree(playerId, name)) return false;
    if (isOwn(playerId, name)) save.run(defaultName(playerId), null, playerId);
    else save.run(name, nameKey(name), playerId);
    return true;
  };
  return { isFree, setName };
}
