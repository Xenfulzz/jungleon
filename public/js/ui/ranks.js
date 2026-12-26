import { RANKS } from '../config.js';
import { rankFor, setsToSettle } from '../core/rating.js';
import { el, number, pixelIcon, plural } from './dom.js';

// One emblem per rank, in the order of RANKS.
const EMBLEMS = [
  ['....#.....', '...##.#...', '...##.##..', '......##..', '..###.....', '.#####....', '.#####....', '..####....', '...##.....', '..........'], // footprint
  ['..........', '.##....##.', '.##....##.', '.###..###.', '##########', '####..####', '##.#..#.##', '##.#..#.##', '.##....##.', '..........'], // binoculars
  ['...#..#...', '..##..##..', '..##..##..', '#........#', '##.####.##', '##.####.##', '..######..', '..######..', '..##..##..', '..........'], // paw
  ['....##....', '....##....', '...####...', '...#..#...', '..##..##..', '..#....#..', '.##.##.##.', '.#..##..#.', '##..##..##', '##########'], // tent
  ['...####...', '..#....#..', '.#....#.#.', '#....##..#', '#...##...#', '#...##...#', '#..##....#', '.#.#....#.', '..#....#..', '...####...'], // compass
  ['.......###', '....######', '..#####.##', '.#####.##.', '.####.###.', '####.####.', '###.####..', '##.####...', '#.###.....', '#.........'], // great leaf
  ['#........#', '##......##', '##########', '#.######.#', '#..####..#', '##########', '.###..###.', '.########.', '..##..##..', '...####...'], // jaguar
];
export const emblem = (index) => { const svg = pixelIcon(EMBLEMS[index]); svg.classList.add('emblem'); return svg; };

/** Current rank and the way to the next one. */
export function rankCard(skill, rated) {
  const rank = rankFor(skill);
  const settling = setsToSettle(rated);
  return el('div.rank-card', {},
    emblem(rank.index),
    el('div', {},
      el('p.rank-name.pixel', {}, rank.name),
      el('p.quiet', {}, `Rating ${number(skill)} of 1,000`),
      el('div.meter', { role: 'img', 'aria-label': rank.next ? `${Math.round(rank.progress * 100)}% of the way to ${rank.next.name}` : 'Highest rank' }, el('span', { style: { '--v': rank.progress } })),
      el('p.quiet', {}, !rated ? 'Finish a Daily Challenge or an Unlimited set to get your first rating.'
        : rank.next ? `${number(rank.next.from - skill)} more to reach ${rank.next.name}.` : 'The highest rank there is.',
      rated && settling ? ` Your rating is still settling, and counts fully after ${plural(settling, 'more set')}.` : '')));
}

export const rankLadder = (current) => el('ol.ladder', {}, RANKS.map((r, i) =>
  el(`li${i === current ? '.here' : ''}`, {}, emblem(i), el('span', {}, r.name), el('b', {}, i ? number(r.from) : 'Start'))));
