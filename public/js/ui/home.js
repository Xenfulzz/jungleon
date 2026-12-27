import { GAME, OWNER } from '../config.js';
import { dayDate, msToNextDay } from '../core/daily.js';
import { rankFor } from '../core/rating.js';
import { currentStreak } from '../core/streak.js';
import { store } from '../store.js';
import { inProgress, ratedGames, resultFor, serverNow, skill, today } from '../session.js';
import { drawLogo } from './logo.js';
import { el, icon, longDate, number, plural } from './dom.js';
import { howToSteps, openHowToPlay, stat, topBar, trail } from './shell.js';
import { emblem, rankCard } from './ranks.js';
import { leaderboard } from './leaderboard.js';
import { isConnected } from '../account.js';
import { onOnline, playersOnline } from '../online.js';
import { legalLinks } from './legal.js';

export function untilNext() {
  const minutes = Math.ceil(msToNextDay(serverNow()) / 60_000);
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
}

/** The same wait to the second, for the ticking countdown: "05:09:42". */
function countdown() {
  const seconds = Math.ceil(msToNextDay(serverNow()) / 1000);
  return [seconds / 3600, (seconds / 60) % 60, seconds % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
}

export function home({ go, play }) {
  const day = today();
  const result = resultFor(day);
  const running = result ? null : inProgress('daily');
  const shown = running?.day ?? day;
  const start = () => {
    if (result) return go('results/' + day);
    if (running || store.get().briefed) return play('daily');
    return openHowToPlay(() => { store.update((s) => { s.briefed = true; }); play('daily'); });
  };
  const daily = Object.values(store.get().results);
  const best = Math.max(0, ...daily.map((r) => r.score));
  const streak = currentStreak(daily.map((r) => r.day), day);
  const rating = skill();
  const rank = rankFor(rating);
  const finished = running ? running.rounds.filter((r) => r.done).length : result ? 7 : 0;

  const next = el('b.num', { role: 'timer' }, countdown());
  const timer = setInterval(() => { next.textContent = countdown(); if (today() !== day) go(''); }, 1000);
  const online = el('p.online', { hidden: true });
  const drawOnline = () => {
    const n = playersOnline();
    online.hidden = !n;
    online.replaceChildren(el('i', { 'aria-hidden': 'true' }), n === 1 ? 'Just you online right now' : `${number(n)} players online now`);
  };
  drawOnline();
  const stopOnline = onOnline(drawOnline);
  const mode = (href, name, text) => el('a.mode', { href }, el('b.pixel', {}, name), el('span', {}, text));

  const view = el('div.home', {},
    el('section.hero', {},
      topBar({ home: false }),
      el('div.title', {}, el('h1', {}, drawLogo()),
        el('div.plaque', {}, el('p.tagline.pixel', {}, GAME.tagline), el('p', {}, '7 categories, 25 seconds each. Rarer answers score more.'))),
      el(`main.menu${result ? '.finished' : ''}`, { id: 'main', tabindex: -1 },
        el('div.menu-head', {}, el('p', {}, el('b', {}, `Daily Challenge #${shown}`), el('span', {}, longDate(dayDate(shown)))), trail(finished)),
        el(`button.primary${result ? '' : '.big'}`, { type: 'button', 'data-sound': result ? 'click' : 'start', onclick: start }, result ? null : icon('play'), result ? 'See results' : running ? 'Continue' : 'Play'),
        el('p.countdown', {}, 'Next Daily Challenge in ', next),
        el('nav.modes', { 'aria-label': 'Game modes' },
          isConnected() ? mode('#/party', 'Party', 'Play with others') : null,
          mode('#/unlimited', 'Unlimited', 'New sets, no waiting'),
          mode('#/practice', 'Practice', 'Pick any category'),
          mode('#/archive', 'Past challenges', 'Replay earlier days')),
        el('dl.menu-stats', {},
          stat('Streak', streak ? plural(streak, 'day') : '0 days'),
          stat('Personal best', best ? number(best) : 'None yet'),
          el('div', {}, el('dt', {}, 'Rank'), el('dd', {}, el('a', { href: '#/stats' }, emblem(rank.index), rank.name)))),
        online)),
    el('div.below', {},
      el('div.columns', {},
        el('section', {}, el('h2', {}, 'Today’s leaderboard'),
          leaderboard(day, { limit: 5, empty: 'Nobody has finished today’s challenge yet. You could be first.' })),
        el('section', {}, el('h2', {}, 'Your rank'), rankCard(rating, ratedGames().length), el('p', {}, el('a', { href: '#/stats' }, 'See all your statistics and GEMs')))),
      el('section.how', {}, el('h2', {}, 'How to play'), el('div.how-grid', {}, howToSteps()), el('p', {}, el('a', { href: '#/faq' }, 'How answers, rarity, GEMs and ranks work'))),
      el('footer.home-foot', {},
        el('a.secondary', { href: OWNER.site, target: '_blank', rel: 'noopener' }, 'Check out more', el('span.sr', {}, ' from Xenfulz (opens in a new tab)')),
        legalLinks())));
  return { view, stop: 0, leave: () => { clearInterval(timer); stopOnline(); } };
}
