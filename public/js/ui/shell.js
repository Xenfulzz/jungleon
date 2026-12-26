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

export const rarityTable = () => el('ul.rarity', {},
  RULES.levels.map((level, i) => el('li', {}, el(`span.dot.r${i}`), el('span', {}, level.name), el('b', {}, level.points))),
  el('li.is-gem', {}, icon('gem'), el('span', {}, 'GEM'), el('b', {}, RULES.gemPoints)));

export const howToSteps = () => [
  el('ol.steps', {},
    el('li', {}, el('b', {}, 'Read the category. '), `There are ${RULES.rounds} in a set, and you get ${RULES.roundMs / 1000} seconds for each.`),
    el('li', {}, el('b', {}, 'Type as many answers as you can. '), 'Press Enter after each one. Small typos are forgiven, and wrong answers cost nothing.'),
    el('li', {}, el('b', {}, 'See what you missed. '), 'Look through the answers for as long as you like, then start the next category when you’re ready.')),
  el('div.stack', {},
    el('p', {}, 'The less familiar an answer is, the more it scores. Each category also hides one GEM: a hand-picked answer that is clever or surprising, but gettable.'),
    rarityTable()),
];

export function openHowToPlay(onstart) {
  const dialog = openDialog('How to play', el('div.stack', {}, howToSteps(),
    onstart ? el('p.quiet', {}, 'You get one go at the Daily Challenge. Once a round starts, its 25 seconds keep running even if you leave the page.') : null,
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
