import { statistics } from '../core/stats.js';
import { rankFor } from '../core/rating.js';
import { canSignIn, signedIn } from '../account.js';
import { openSettings } from './settings.js';
import { BANK, SUBJECTS, byId } from '../data/index.js';
import { ratedGames, today } from '../session.js';
import { store } from '../store.js';
import { el, icon, number, plural } from './dom.js';
import { applySettings, stat, topBar } from './shell.js';
import { rankCard, rankLadder } from './ranks.js';

export function stats() {
  const state = store.get();
  const s = statistics(state, ratedGames(), today(), byId);
  const rank = rankFor(s.skill);
  const bestRank = rankFor(Math.max(state.bestSkill, s.skill));
  const most = Math.max(1, ...s.subjects.map((x) => x.average));
  const scoreRow = (name, x) => el('tr', {}, el('th', { scope: 'row' }, name), el('td', {}, number(x.played)), el('td', {}, number(x.highest)), el('td', {}, number(x.average)));
  return { stop: 4, view: el('div.page', {}, topBar(), el('main.sheet', { id: 'main', tabindex: -1 },
    el('h1', {}, 'Your statistics'),
    canSignIn() && !signedIn() ? el('div.button-row', {}, el('p.quiet', {}, 'These are only saved in this browser.'), el('button.secondary', { type: 'button', onclick: () => openSettings(applySettings) }, 'Sign in to keep them')) : null,
    el('section', {}, rankCard(s.skill, s.rated),
      s.ratings.length > 1 ? form(s.ratings) : null,
      s.rated ? el('p.quiet', {}, `Best ever: ${bestRank.name}, rating ${number(Math.max(state.bestSkill, s.skill))}.`) : null,
      el('details.every', {}, el('summary', {}, 'All ranks and how the rating works'), rankLadder(rank.index, bestRank.index),
        el('p', {}, 'Each finished set is marked out of 1,000: half for points, then for how rare your answers were, finding the Jungle Jackpot, and scoring evenly across all seven categories. Your rating is the average of your last ten sets, so playing more doesn’t raise it, but playing better does. It measures how you play Jungleon and nothing else.'))),
    el('section', {}, el('h2', {}, 'Games'),
      el('dl.stats', {}, stat('Games played', number(s.played)), stat('Highest score', number(s.highest)), stat('Average score', number(s.average)), stat('Current streak', plural(s.streak, 'day')), stat('Longest streak', plural(s.longest, 'day'))),
      s.played ? el('div.scroll-x', {}, el('table.scores', {}, el('thead', {}, el('tr', {}, el('td'), ['Played', 'Highest', 'Average'].map((h) => el('th', { scope: 'col' }, h)))),
        el('tbody', {}, scoreRow('Daily Challenge', s.daily), scoreRow('Unlimited', s.unlimited)))) : null),
    el('section', {}, el('h2', {}, 'Category strengths'),
      s.subjects.length ? [el('p.quiet', {}, 'Your average points per round in each subject.'),
        el('ul.strengths', {}, s.subjects.map((x) => el('li', {}, el('span', {}, SUBJECTS[x.id], el('small', {}, plural(x.rounds, 'round'))), el('b.num', {}, number(x.average)), el('span.meter', { 'aria-hidden': 'true' }, el('span', { style: { '--v': x.average / most } })))))]
        : el('p', {}, 'Finish a Daily Challenge or an Unlimited set and your strongest subjects will show up here.')),
    el('section', {}, el('h2', {}, 'Rarest finds'),
      s.rare.length ? [el('p.quiet', {}, `${plural(s.rare.length, 'Ultra Rare answer')} so far. The latest are first.`), el('ul.finds', {}, s.rare.slice(0, 12).map((a) => el('li', {}, el('b', {}, a.name), el('small', {}, a.prompt))))]
        : el('p', {}, 'Your 300-point answers will be collected here.')),
    gems(state.gems))) };
}

/** Rating of each recent set, oldest to newest. */
const form = (ratings) => el('div.form', { role: 'img', 'aria-label': `Recent set ratings: ${ratings.join(', ')}` },
  ratings.map((r) => el('span', { style: { '--v': r / 1000 } }, el('small', {}, r))));

function gems(found) {
  const mine = Object.keys(found).filter((id) => byId.has(id)).sort((a, b) => found[b] - found[a]).map((id) => byId.get(id));
  const perSubject = Object.entries(SUBJECTS).map(([id, name]) => [name, mine.filter((q) => q.subject === id).length, BANK.filter((q) => q.subject === id).length]);
  return el('section', {}, el('h2', {}, 'Jungle Jackpot collection'),
    el('p', {}, el('b', {}, `${number(mine.length)} of ${number(BANK.length)}`), ' found in Daily Challenges and Unlimited.'),
    mine.length ? el('ul.gem-list', {}, mine.map((q) => el('li', {}, icon('crown'), el('p', {}, el('b', {}, q.answers[q.gemIndex].name), el('span', {}, q.prompt), el('small', {}, q.gemNote))))) : null,
    el('ul.gem-counts', {}, perSubject.map(([name, n, of]) => el(`li${n ? '' : '.none'}`, {}, el('span', {}, name), el('b', {}, `${n}/${of}`)))));
}
