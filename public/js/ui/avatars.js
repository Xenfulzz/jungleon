// The party characters, drawn as pixels. All but the toucan are symmetrical, so only the left half is written out.
import { CHARACTERS, COLOURS, cleanAvatar, isUnlocked } from '../core/avatars.js';
import { statistics } from '../core/stats.js';
import { byId } from '../data/index.js';
import { ratedGames, today } from '../session.js';
import { store } from '../store.js';
import { el, number } from './dom.js';

// a main, b markings, c face, d highlight. The rest are the same in every colour.
const FIXED = { k: '#12211f', e: '#12211f', w: '#fbf6e4', o: '#f0a03c', y: '#f8cf6a', O: '#8f4a2c', p: '#e98f8f', g: '#d9e36b' };
const NATURAL = {
  monkey: '#a4714a #7c5032 #f0cfa0 #f0cfa0', parrot: '#d8503f #3f7fc4 #fbf6e4 #f3c04b', frog: '#69b455 #3f8240 #dcecae #dcecae',
  toucan: '#2f4a46 #1d3330 #fbf6e4 #d8503f', sloth: '#a08a68 #5f4c38 #e8dab4 #e8dab4', snake: '#6fae4f #cfb04a #eadf9e #eadf9e',
  owl: '#9a6f49 #6d4a30 #e9cfa1 #e9cfa1', crocodile: '#5c9a58 #3a6e45 #cfe0a0 #cfe0a0', jaguar: '#e2a548 #6e4322 #fbe8c0 #fbe8c0',
};
const COATS = {
  sunset: '#ee8159 #a83f5a #ffe0b0 #ffd166', frost: '#8ccbe8 #4b84b8 #f0fbff #ffffff',
  midnight: '#6a58a4 #3c2f6b #c9bdf0 #8fe9da', golden: '#f5c542 #b87a1e #fff4c9 #ffffff',
};
const HALVES = {
  monkey: '.....kkk ...kkaaa ..kaaaaa ..kaccaa kkkccccc kckccecc kckccecc kkkccccc ..kacccc ..kccccb ..kccccc ...kckkk ....kccc .....kkk',
  parrot: '......kk ....kkdd ...kaadd ..kaaaaa ..kawwaa ..kawewo ..kawwoo ..kaaayo ..kaaaao ..kaaaak ..kbaaaa ..kbbaaa ...kkbaa .....kkk',
  frog: '..kkk... .kwwwk.. .kweekkk .kwwwaaa kaaaaaaa kaaaaaaa kaaaaaab kaaaaaaa kakaaaaa kaakkkkk .kaccccc ..kkcccc ....kkkk ........',
  sloth: '....kkkk ..kkaaaa .kaaaaaa .kaacccc kaaccccc kacbbccc kacbebcc kaccbbcc kaccccck kaccccck .kacckcc .kaacckk ..kkaacc ....kkkk',
  snake: '........ ....kkkk ..kkaaaa .kaaabaa .kwwaaba kaweeaaa kawwaaab kaaaaaaa .kaaaaka ..kccccc ...kkkkk .......p .......p ......p.',
  owl: 'kk...... kakk.... kaaakkkk kaaaaaaa kacccaaa kcwwwcaa kcweewco kcweewco kcwwwcao kacccaaa kabaabaa .kaabaab ..kkaaaa ....kkkk',
  crocodile: '..kkk... .kagak.. .kaeakkk .kaaaaaa kaabaaba kaaaaaaa .kaabaaa ..kaaaaa ..kaaaka .kaaaaaa .kkkkkkk .kwkwkwk .kcccccc ..kkkkkk',
  jaguar: '.kkk.... kabbkkkk kabbaaaa kkaaabaa .kabaaab .kaaaaaa kaaggaaa kaageaaa kbaaaccc kaaacccp kbaccccp .kacckkk ..kkcccc ....kkkk',
};
const TOUCAN = '....kkkkk....... ..kkaaaaakkkk... .kaaaccckyyyykk. .kaacccckyyyyyyk .kaacecckooooook .kaacccckooookOk .kaaccckkkkk.kkk .kaaccck........ .kaacccck....... kaaabcccak...... kaaabbccak...... kaabbbaaak...... .kaaadddak...... ..kkkkkkk.......';
const rowsOf = (id) => (id === 'toucan' ? TOUCAN.split(' ') : HALVES[id].split(' ').map((half) => half + [...half].reverse().join('')));

const NS = 'http://www.w3.org/2000/svg';
export function avatar(value, className = '') {
  const [id, coat] = cleanAvatar(value).split('.');
  const [a, b, c, d] = (coat === 'natural' ? NATURAL[id] : COATS[coat]).split(' ');
  const colours = { ...FIXED, a, b, c, d };
  const rows = rowsOf(id);
  const svg = document.createElementNS(NS, 'svg');
  for (const [key, text] of Object.entries({ viewBox: `0 0 16 ${rows.length}`, class: `avatar ${className}`, 'aria-hidden': 'true', 'shape-rendering': 'crispEdges' })) svg.setAttribute(key, text);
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

function progress() {
  const s = statistics(store.get(), ratedGames(), today(), byId);
  return { ...s, rare: s.rare.length, skill: Math.max(s.skill, store.get().bestSkill), wins: store.get().partyWins };
}

/** The player's own character. If something is no longer unlocked (a new browser, say), it falls back. */
export function myAvatar() {
  const now = progress();
  const [id, coat] = cleanAvatar(store.get().avatar).split('.');
  const allowed = (list, x) => (isUnlocked(list.find((i) => i.id === x), now) ? x : list[0].id);
  return `${allowed(CHARACTERS, id)}.${allowed(COLOURS, coat)}`;
}

/** Choosing a character and colour. Locked ones show how to earn them. */
export function avatarPicker(onpick) {
  const box = el('div.stack');
  const pick = (value) => { store.update((s) => { s.avatar = value; }); draw(); onpick(value); };
  function draw() {
    const now = progress();
    const [id, coat] = myAvatar().split('.');
    const choice = (item, value, chosen) => {
      const open = isUnlocked(item, now);
      const left = item.of ? `${item.how} (${number(Math.min(item.of, item.has(now)))}/${number(item.of)})` : '';
      return el('li', {}, el(`button.pick${open ? '' : '.locked'}`, {
        type: 'button', 'aria-pressed': String(chosen), 'aria-disabled': String(!open), 'data-sound': open ? 'click' : 'none', 'data-pick': item.id,
        onclick: () => { if (open) { pick(value); box.querySelector(`[data-pick="${item.id}"]`)?.focus(); } },
      }, avatar(value), el('b', {}, item.name), open ? null : el('small', {}, left)));
    };
    box.replaceChildren(
      el('h3', {}, 'Character'), el('ul.picks', {}, CHARACTERS.map((c) => choice(c, `${c.id}.${coat}`, c.id === id))),
      el('h3', {}, 'Colour, earned with streaks'), el('ul.picks', {}, COLOURS.map((c) => choice(c, `${id}.${c.id}`, c.id === coat))));
  }
  draw();
  return { box, draw };
}
