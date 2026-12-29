import { RANKS } from '../config.js';
import { rankFor, setsToSettle } from '../core/rating.js';
import { game as sound } from '../audio/effects.js';
import { el, number, plural } from './dom.js';
import { goldRain, openDialog } from './shell.js';

// One badge per rank, in the order of RANKS. The animals are symmetrical, so only the left half is written out.
// a main, b markings, c face, d highlight. The rest are the same for every animal.
const FIXED = { k: '#12211f', e: '#12211f', w: '#fbf6e4', o: '#f0a03c', y: '#f8cf6a', O: '#8f4a2c', p: '#e98f8f', g: '#d9e36b' };
const BADGES = [
  ['#a08a68 #5f4c38 #e8dab4 #e8dab4', '....kkkk ..kkaaaa .kaaaaaa .kaacccc kaaccccc kacbbccc kacbebcc kaccbbcc kaccccck kaccccck .kacckcc .kaacckk ..kkaacc ....kkkk'],
  ['#a4714a #7c5032 #f0cfa0 #f0cfa0', '.....kkk ...kkaaa ..kaaaaa ..kaccaa kkkccccc kckccecc kckccecc kkkccccc ..kacccc ..kccccb ..kccccc ...kckkk ....kccc .....kkk'],
  ['#69b455 #3f8240 #dcecae #dcecae', '..kkk... .kwwwk.. .kweekkk .kwwwaaa kaaaaaaa kaaaaaaa kaaaaaab kaaaaaaa kakaaaaa kaakkkkk .kaccccc ..kkcccc ....kkkk ........'],
  ['#d8503f #3f7fc4 #fbf6e4 #f3c04b', '......kk ....kkdd ...kaadd ..kaaaaa ..kawwaa ..kawewo ..kawwoo ..kaaayo ..kaaaao ..kaaaak ..kbaaaa ..kbbaaa ...kkbaa .....kkk'],
  ['#9a6f49 #6d4a30 #e9cfa1 #e9cfa1', 'kk...... kakk.... kaaakkkk kaaaaaaa kacccaaa kcwwwcaa kcweewco kcweewco kcwwwcao kacccaaa kabaabaa .kaabaab ..kkaaaa ....kkkk'],
  ['#5c9a58 #3a6e45 #cfe0a0 #cfe0a0', '..kkk... .kagak.. .kaeakkk .kaaaaaa kaabaaba kaaaaaaa .kaabaaa ..kaaaaa ..kaaaka .kaaaaaa .kkkkkkk .kwkwkwk .kcccccc ..kkkkkk'],
  ['#f5c542 #b87a1e #fff4c9 #ffffff', '.kkk.... kabbkkkk kabbaaaa kkaaabaa .kabaaab .kaaaaaa kaaggaaa kaageaaa kbaaaccc kaaacccp kbaccccp .kacckkk ..kkcccc ....kkkk'], // golden
];

const NS = 'http://www.w3.org/2000/svg';
export function emblem(index) {
  const [coat, half] = BADGES[index];
  const [a, b, c, d] = coat.split(' ');
  const colours = { ...FIXED, a, b, c, d };
  const rows = half.split(' ').map((row) => row + [...row].reverse().join(''));
  const svg = document.createElementNS(NS, 'svg');
  for (const [key, text] of Object.entries({ viewBox: `0 0 16 ${rows.length}`, class: 'emblem', 'aria-hidden': 'true', 'shape-rendering': 'crispEdges' })) svg.setAttribute(key, text);
  const squares = {};
  rows.forEach((row, y) => [...row].forEach((letter, x) => { if (letter !== '.') (squares[letter] ??= []).push(`M${x} ${y}h1v1h-1z`); }));
  for (const [letter, list] of Object.entries(squares)) {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', list.join(''));
    path.setAttribute('fill', colours[letter]);
    svg.append(path);
  }
  return svg;
}

/** Current rank and the way to the next one. */
export function rankCard(skill, rated) {
  const rank = rankFor(skill);
  const settling = setsToSettle(rated);
  return el('div.rank-card', {},
    emblem(rank.index),
    el('div', {},
      el('p.rank-name.pixel', {}, rank.name),
      el('p', {}, RANKS[rank.index].line),
      el('div.meter', { role: 'img', 'aria-label': rank.next ? `${Math.round(rank.progress * 100)}% of the way to ${rank.next.name}` : 'Highest rank' }, el('span', { style: { '--v': rank.progress } })),
      el('p.quiet', {}, !rated ? 'Finish a Daily Challenge or an Unlimited set to get your first rating.'
        : rank.next ? `Rating ${number(skill)}. ${number(rank.next.from - skill)} more to reach ${rank.next.name}.` : `Rating ${number(skill)}. The highest rank there is.`,
      rated && settling ? ` Your rating is still settling, and counts fully after ${plural(settling, 'more set')}.` : '')));
}

/** Every rank. The ones above `reached` are shadows until they're earned. */
export const rankLadder = (current, reached = RANKS.length) => el('ol.ladder', {}, RANKS.map((r, i) =>
  el(`li${i === current ? '.here' : ''}${i > reached ? '.locked' : ''}`, {}, emblem(i),
    el('span', {}, el('b', {}, r.name), el('small', {}, i > reached ? 'Not reached yet' : r.line)), el('b.num', {}, i ? number(r.from) : 'Start'))));

/** The big moment when a set takes someone up a rank. */
export function celebrateRank(index, first) {
  const { name, line } = RANKS[index];
  const dialog = openDialog(first ? 'Your first rank' : 'Rank up!', el('div.rank-up', {}, emblem(index), el('p.rank-name.pixel', {}, name), el('p', {}, line),
    el('button.primary', { type: 'button', autofocus: true, onclick: () => dialog.close() }, 'Nice')));
  sound.rankUp();
  if (!first) goldRain();
}
