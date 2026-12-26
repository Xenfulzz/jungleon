// The menus for Unlimited, Practice and past challenges.
import { dayDate } from '../core/daily.js';
import { SUBJECTS } from '../data/index.js';
import { inProgress, openCategories, resultFor, startPractice, startReplay, startUnlimited, today } from '../session.js';
import { store } from '../store.js';
import { el, icon, number, plural, shortDate } from './dom.js';
import { openDialog, stat, topBar } from './shell.js';

const page = (title, intro, ...content) => el('div.page', {}, topBar(),
  el('main.sheet', { id: 'main', tabindex: -1 }, el('header.stack', {}, el('h1', {}, title), el('p', {}, intro)), content));

export function unlimited({ play }) {
  const { sets, older, run, bestRun } = store.get().unlimited;
  const waiting = inProgress('unlimited');
  const begin = (fresh) => { startUnlimited({ fresh }); play('unlimited'); };
  const restart = () => {
    const dialog = openDialog('Start again?', el('div.stack', {},
      el('p', {}, `This ends your run on ${number(run.score)} points. Your records are kept.`),
      el('div.button-row', {}, el('button.primary', { type: 'button', 'data-sound': 'start', onclick: () => { dialog.close(); begin(true); } }, 'Start a new run'),
        el('button.secondary', { type: 'button', 'data-sound': 'back', onclick: () => dialog.close() }, 'Keep this run'))));
  };
  return { stop: 2, view: page('Unlimited', `Sets of seven random categories, for as long as you like. Finish a set, then keep going to build a longer run.`,
    run ? el('p', {}, el('b', {}, `Your run: ${number(run.score)} points`), ` over ${plural(run.rounds, 'category', 'categories')}.`) : null,
    el('div.button-row', {},
      el('button.primary.big', { type: 'button', 'data-sound': 'start', onclick: () => (waiting ? play('unlimited') : begin(false)) }, icon('play'), run ? 'Continue run' : 'Start a run'),
      run ? el('button.secondary', { type: 'button', onclick: restart }, 'Start again') : null),
    el('dl.stats', {},
      stat('Best set', number(Math.max(0, older.best, ...sets.map((g) => g.score)))),
      stat('Best run', number(bestRun?.score ?? 0), bestRun ? plural(bestRun.rounds, 'category', 'categories') : null),
      stat('Sets finished', number(sets.length + older.games))),
    el('p.quiet', {}, 'Unlimited has its own records and never affects your daily score or streak. Finished sets do count towards your rank.')) };
}

export function practice({ play, args }) {
  const open = openCategories();
  const { bests } = store.get();
  const list = el('ul.category-list');
  const begin = (id) => { startPractice(id); play('practice'); };
  const show = (subject) => {
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.subject === subject)));
    list.replaceChildren(...open.filter((q) => q.subject === subject).sort((a, b) => a.prompt.localeCompare(b.prompt)).map((q) =>
      el('li', {}, el('button', { type: 'button', 'data-sound': 'start', onclick: () => begin(q.id) }, el('span', {}, q.prompt), el('b', {}, bests[q.id] ? el('span', {}, number(bests[q.id].score)) : el('small', {}, 'Not played'))))));
  };
  const tabs = el('div.tabs', { role: 'group', 'aria-label': 'Subjects' }, Object.entries(SUBJECTS).map(([id, name]) =>
    el('button', { type: 'button', 'data-subject': id, onclick: () => { history.replaceState(null, '', '#/practice/' + id); show(id); } }, name)));
  show(SUBJECTS[args[0]] ? args[0] : 'geography');
  return { stop: 2, view: page('Practice', 'Play any single category. It won’t touch your daily score, streak or rank, but your best score in each category is kept.',
    el('div.button-row', {}, el('button.primary', { type: 'button', 'data-sound': 'start', onclick: () => begin(open[Math.floor(Math.random() * open.length)].id) }, 'Surprise me')),
    el('section', {}, tabs, list),
    el('p.quiet', {}, 'Categories in the coming days’ challenges aren’t listed, so nothing is spoiled.')) };
}

export function archive({ play }) {
  const now = today();
  const PAGE = 30;
  const list = el('ol.archive');
  let shown = 0;
  const more = el('button.secondary', { type: 'button', onclick: () => fill() }, 'Show older days');
  const row = (day) => {
    const result = resultFor(day);
    return el('li', {}, el('div', {}, el('b', {}, `#${day}`), el('span', {}, shortDate(dayDate(day)))),
      el('p', {}, result ? [el('b', {}, number(result.score)), ` points, ${plural(result.correct, 'answer')}`] : el('span.quiet', {}, day === now ? 'Not played yet' : 'Missed')),
      el('div.button-row', {},
        result ? el('a.secondary', { href: '#/results/' + day }, 'Results') : null,
        day === now ? (result ? null : el('a.secondary', { href: '#/' }, 'Go to today')) : el('button.secondary', { type: 'button', 'data-sound': 'start', onclick: () => { startReplay(day); play('practice'); } }, 'Replay')));
  };
  const fill = () => {
    const until = Math.max(0, now - shown - PAGE);
    for (let day = now - shown; day > until; day--) list.append(row(day));
    shown = now - until;
    more.hidden = until === 0;
  };
  fill();
  return { stop: 3, view: page('Past challenges', `Look back at your results, or play an earlier day. Replays are practice: they don’t count for streaks, records or the leaderboard.`,
    list, more, el('p.quiet', {}, `Your results are saved in this browser. Clearing its data removes them. Challenges began on ${shortDate(dayDate(1))}, and there’s a new one every day at midnight UTC.`)) };
}

