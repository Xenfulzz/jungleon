// Pieces shared by every screen: the top bar, pop-up windows and small building blocks.
import { GAME, RULES } from '../config.js';
import { store } from '../store.js';
import { el, icon } from './dom.js';
import { openSettings, soundButton } from './settings.js';

export function topBar({ nav = true, home = true } = {}) {
  return el('header.top-bar', {},
    home ? el('a.brand', { href: '#/', 'data-sound': 'back', 'aria-label': `${GAME.name} home` }, icon('home'), el('span', {}, GAME.name)) : null,
    nav ? el('nav', { 'aria-label': 'Main' },
      el('button.link', { type: 'button', onclick: () => openHowToPlay() }, 'How to play'),
      el('a.link', { href: '#/faq' }, 'FAQ'),
      el('a.link', { href: '#/stats' }, 'Stats')) : null,
    el('div.top-tools', {}, soundButton(),
      el('button.icon-button', { type: 'button', 'aria-label': 'Settings', title: 'Settings', onclick: () => openSettings(applySettings) }, icon('settings'))));
}

export function openDialog(title, body, { onclose } = {}) {
  const dialog = el('dialog.dialog', { 'aria-label': title },
    el('div.dialog-inner', {},
      el('div.dialog-head', {}, el('h2', {}, title),
        el('button.icon-button', { type: 'button', 'aria-label': 'Close', 'data-sound': 'back', onclick: () => dialog.close() }, icon('close'))),
      body));
  dialog.addEventListener('close', () => { dialog.remove(); onclose?.(); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

/** How good an answer is, as one to five little blocks. */
export const pips = (level) => el('span.pips', { 'aria-hidden': 'true' }, [0, 1, 2, 3, 4].map((i) => el(`i${i <= level ? '.on' : ''}`)));

/** What answers are worth, worst to best. */
export const rarityTable = () => el('ul.rarity', {},
  [...RULES.levels, { name: RULES.gemName, points: RULES.gemPoints }].map((level, i) => el(`li.${i === 4 ? 'gem' : 'r' + i}`, {}, pips(i), el('span', {}, level.name), el('b.num', {}, level.points))));

export const howToSteps = () => [
  el('ol.steps', {},
    el('li', {}, el('b', {}, 'Read the category. '), `${RULES.rounds} in a set, ${RULES.roundMs / 1000} seconds each.`),
    el('li', {}, el('b', {}, 'Type as many answers as you can. '), 'Wrong ones cost nothing.'),
    el('li', {}, el('b', {}, 'Avoid the obvious. '), 'Answers other people won’t think of score more.')),
  rarityTable(),
  el('p', {}, `Every category hides one ${RULES.gemName}.`),
];

export function openHowToPlay(onstart) {
  const dialog = openDialog('How to play', el('div.stack', {}, howToSteps(),
    onstart ? el('p.quiet', {}, 'You get one go a day, and the clock keeps running if you leave.') : null,
    el('button.primary', { type: 'button', autofocus: true, 'data-sound': onstart ? 'start' : 'click', onclick: () => { dialog.close(); onstart?.(); } }, onstart ? 'Start round 1' : 'Got it')));
}

let scene;
export function applySettings(jungle) {
  scene = jungle ?? scene;
  const { calm } = store.get().settings;
  document.documentElement.classList.toggle('calm', calm);
  scene?.setCalm(calm);
}
export const isCalm = () => store.get().settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The trail of rounds. done = finished stops, current = where the player is (or -1). */
export function trail(done, current = -1, total = RULES.rounds) {
  return el('ol.trail', { 'aria-label': current >= 0 ? `Round ${current + 1} of ${total}` : `${done} of ${total} rounds complete` },
    Array.from({ length: total }, (_, i) => el(`li${i < done ? '.done' : ''}${i === current ? '.here' : ''}`, { 'aria-hidden': 'true' }, i < done ? icon('leaf') : null)));
}

export const stat = (label, value, note) => el('div', {}, el('dt', {}, label), el('dd', {}, value, note ? el('small', {}, note) : null));

/** Gold pixels falling down the whole screen, for the best moments. Skipped in calm mode. */
export function goldRain(count = 46) {
  if (isCalm() || !document.body.animate) return;
  const layer = el('div.burst', { 'aria-hidden': 'true', style: { left: '0', top: '0' } });
  // An open window sits above the page, so the rain has to fall inside it.
  (document.querySelector('dialog[open]') ?? document.body).append(layer);
  const runs = Array.from({ length: count }, (_, i) => {
    const bit = el('i', { style: { background: ['#ffd257', '#fff0b8', '#e59f2f'][i % 3] } });
    layer.append(bit);
    const x = Math.random() * innerWidth;
    return bit.animate([{ transform: `translate(${x}px, -20px)` }, { transform: `translate(${x + Math.random() * 80 - 40}px, ${innerHeight + 20}px) rotate(180deg)` }],
      { duration: 1100 + Math.random() * 900, delay: Math.random() * 500, easing: 'cubic-bezier(.4,.1,.8,.8)', fill: 'both' }).finished;
  });
  Promise.allSettled(runs).then(() => layer.remove());
}

/** A small burst of pixel leaves and sparks. Decoration only, and skipped in calm mode. */
export function burst(node, { count = 14, colors = ['#8fe3d6', '#f6f0d8', '#8dbd93'], reach = 90 } = {}) {
  if (isCalm() || !node.animate) return;
  const box = node.getBoundingClientRect();
  const layer = el('div.burst', { 'aria-hidden': 'true', style: { left: `${box.left + box.width / 2}px`, top: `${box.top + box.height / 2}px` } });
  document.body.append(layer);
  const runs = Array.from({ length: count }, (_, i) => {
    const bit = el('i', { style: { background: colors[i % colors.length] } });
    layer.append(bit);
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const far = reach * (0.5 + Math.random() * 0.6);
    const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far];
    return bit.animate([
      { transform: 'translate(0, 0) scale(1.4)', opacity: 1 },
      { transform: `translate(${x}px, ${y}px) scale(1)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${x * 1.1}px, ${y + 26}px) scale(.4)`, opacity: 0 },
    ], { duration: 650 + Math.random() * 450, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'forwards' }).finished;
  });
  Promise.allSettled(runs).then(() => layer.remove());
}
