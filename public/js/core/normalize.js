// Turns whatever a player types into a comparable key, so that
// "The Czech Republics", "czech republic" and "CZECH-REPUBLIC" all match.

const SPELLINGS = {
  color: 'colour', gray: 'grey', aluminum: 'aluminium', sulfur: 'sulphur', donut: 'doughnut',
  jewelry: 'jewellery', tire: 'tyre', yoghurt: 'yogurt', airplane: 'aeroplane', mt: 'mount',
  st: 'saint', and: '', chili: 'chilli', chilies: 'chillies', pajama: 'pyjama', pajamas: 'pyjamas', omelet: 'omelette',
  mold: 'mould', theater: 'theatre', center: 'centre', gage: 'gauge', armor: 'armour', harbor: 'harbour',
};

const LETTERS = { ß: 'ss', ø: 'o', æ: 'ae', œ: 'oe', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i' };

export function words(text) {
  return String(text)
    .toLowerCase()
    .replace(/[ßøæœłđðþı]/g, (c) => LETTERS[c])
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/\+/g, ' plus ')
    .replace(/#/g, ' sharp ')
    .replace(/@/g, ' at ')
    .replace(/%/g, ' percent ')
    .replace(/['’‘`´.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

// Folds plurals together: boxes/box, knives/knife, berries/berry, shoes/shoe.
// It does not need to give real words, only the same result for both forms.
function stem(word) {
  let w = word;
  if (/\d/.test(w)) return w;
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  if (w.length > 3 && w.endsWith('v')) w = w.slice(0, -1) + 'f';
  if (w.length > 3 && w.endsWith('y')) w = w.slice(0, -1) + 'i';
  return w;
}

/**
 * Turns text into a key for matching.
 * @param {string} text
 * @param {string[]} [ignore] words this question treats as optional ("Lake", "FC")
 * @param {boolean} [foldPlurals] false keeps the exact spelling
 */
export function toKey(text, ignore = [], foldPlurals = true) {
  let list = words(text);
  if (list.length > 1 && /^(the|a|an|some|my)$/.test(list[0])) list = list.slice(1);
  const kept = list.filter((w) => !ignore.includes(w));
  if (kept.length) list = kept;
  const joined = list.map((w) => SPELLINGS[w] ?? w).map((w) => (foldPlurals ? stem(w) : w)).join('');
  return joined || list.join('');
}
