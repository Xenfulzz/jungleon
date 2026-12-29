// What a finished round looks like: the points, your answers, the best answer and what you missed.
// Used between rounds and again on the results page.
import { RULES } from '../config.js';
import { seededRandom, shuffle } from '../core/daily.js';
import { pointsFor } from '../core/scoring.js';
import { byId } from '../data/index.js';
import { reportMissing } from '../session.js';
import { el, icon, number, plural } from './dom.js';

const levelOf = (a) => (a.gem ? 'gem' : 'r' + RULES.levels.findIndex((l) => l.points === a.points));
export const answerChip = (a) => el(`li.${levelOf(a)}`, {}, a.gem ? icon('crown') : null, el('span', {}, a.name), el('b', {}, a.points));

/** A handful of good answers the player didn't get: mostly rare, with a couple of easier ones. */
function goodMisses(q, record) {
  const had = new Set(record.found.map((a) => a.name));
  const pool = shuffle(q.answers.filter((a) => !a.gem && !had.has(a.name)), seededRandom('missed' + q.id));
  const take = (level, n) => pool.filter((a) => a.level === level).slice(0, n);
  const picks = [...take(3, 3), ...take(2, 4), ...take(1, 2)];
  return (picks.length >= 5 ? picks : pool.slice(0, 9)).map((a) => ({ name: a.name, points: pointsFor(a), gem: false }));
}

export function roundReview(record) {
  const q = byId.get(record.id);
  const gem = q?.answers[q.gemIndex];
  const gotGem = record.found.some((a) => a.gem);
  const misses = q ? goodMisses(q, record) : [];
  return el('div.review-body', {},
    gem ? el(`div.gem-note${gotGem ? '.got' : ''}`, {}, icon('crown'),
      el('p', {}, el('b', {}, gotGem ? `You got the ${RULES.gemName}: ${gem.name}, +${RULES.gemPoints}` : `The ${RULES.gemName} was ${gem.name}`), el('span', {}, q.gemNote))) : null,
    el('div.review-columns', {},
      el('section', {}, el('h3', {}, record.found.length ? `Your answers (${record.found.length})` : 'No accepted answers'),
        record.found.length ? el('ul.found', {}, [...record.found].sort((a, b) => b.points - a.points).map(answerChip)) : el('p.quiet', {}, 'It happens. Have a look at what would have counted.')),
      misses.length ? el('section', {}, el('h3', {}, 'Good ones you missed'), el('ul.found.unearned', {}, misses.map(answerChip))) : null),
    record.missed.length ? el('section', {}, el('h3', {}, `Not accepted (${record.missed.length})`),
      el('div.missed', {}, record.missed.map((text) => reportButton(record.id, text))),
      el('p.quiet', {}, 'Think one should count? Tap it to report it.')) : null,
    q ? allAnswers(q, record) : null);
}

function allAnswers(q, record) {
  const mine = new Set(record.found.map((a) => a.name));
  const list = el('ul.all-answers');
  const every = el('details.every', {}, el('summary', {}, `See all ${number(q.answers.length)} accepted answers, or report a missing one`), reportForm(q.id), list);
  every.addEventListener('toggle', () => {
    if (!every.open || list.childElementCount) return;
    const sorted = [...q.answers].sort((a, b) => pointsFor(b) - pointsFor(a) || a.name.localeCompare(b.name));
    list.append(...sorted.map((a) => el(`li.${a.gem ? 'gem' : 'r' + a.level}${mine.has(a.name) ? '.mine' : ''}`, {}, el('span', {}, a.name), el('b', {}, pointsFor(a)))));
  });
  return every;
}

const thanks = (res) => (res.offline ? 'saved, and sent when you’re back online' : res.status === 'already-accepted' ? 'already on the list' : res.status === 'saved' ? 'reported, thank you' : res.error);

function reportButton(questionId, text) {
  const button = el('button.chip', { type: 'button', 'aria-label': `Report ${text} as a missing answer`, onclick: async () => {
    button.disabled = true;
    button.textContent = `${text}: ${thanks(await reportMissing(questionId, text))}`;
  } }, text);
  return button;
}

function reportForm(questionId) {
  const input = el('input', { maxlength: 60, placeholder: 'An answer we’re missing', 'aria-label': 'An answer we’re missing', autocomplete: 'off' });
  const status = el('p.quiet', { role: 'status' });
  return el('form.report', { onsubmit: async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    status.textContent = `${text}: ${thanks(await reportMissing(questionId, text))}.`;
    input.value = '';
  } }, el('div.field-row', {}, input, el('button.secondary', { type: 'submit' }, 'Report')), status);
}

/** A round as one line that opens to show the review. */
export function roundRow(record, i, most) {
  const body = el('div.round-detail');
  const details = el('details', {},
    el('summary', {},
      el('span.n.pixel', {}, i + 1),
      el('span.what', {}, record.prompt, el('small', {}, plural(record.found.length, 'answer'), record.found.some((a) => a.gem) ? [`, with the ${RULES.gemName} `, icon('crown')] : null)),
      el('b.num', {}, number(record.score)),
      el('span.meter', { 'aria-hidden': 'true' }, el('span', { style: { '--v': record.score / most } }))), body);
  details.addEventListener('toggle', () => { if (details.open && !body.childElementCount) body.append(roundReview(record)); });
  return el('li', { style: { '--i': i } }, details);
}
