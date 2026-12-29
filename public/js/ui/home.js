import { OWNER } from '../config.js';
import { msToNextDay } from '../core/daily.js';
import { rankFor } from '../core/rating.js';
import { currentStreak } from '../core/streak.js';
import { store } from '../store.js';
import { inProgress, ratedGames, resultFor, serverNow, skill, today } from '../session.js';
import { drawLogo } from './logo.js';
import { el, icon, number, plural } from './dom.js';
import { openHowToPlay, rarityTable, topBar, trail } from './shell.js';
import { emblem } from './ranks.js';
import { leaderboard } from './leaderboard.js';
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
  const streak = currentStreak(daily.map((r) => r.day), day);
  const rank = rankFor(skill());

  const next = el('b.num', { role: 'timer' }, countdown());
  const timer = setInterval(() => { next.textContent = countdown(); if (today() !== day) go(''); }, 1000);
  const online = el('p.online', { hidden: true });
  const drawOnline = () => {
    const n = playersOnline();
    online.hidden = !n;
    online.replaceChildren(el('i', { 'aria-hidden': 'true' }), n === 1 ? 'Just you online' : `${number(n)} online now`);
  };
  drawOnline();
  const stopOnline = onOnline(drawOnline);
  const mode = (href, name) => el('a.mode.pixel', { href }, name);

  const view = el('div.home', {},
    el('section.hero', {},
      topBar({ home: false }),
      el('div.title', {}, el('h1', {}, drawLogo())),
      el('main.menu', { id: 'main', tabindex: -1 },
        el('div.menu-head', {}, el('b', {}, `Daily Challenge #${shown}`), el('p.countdown', {}, 'Next in ', next)),
        el('button.primary.big', { type: 'button', 'data-sound': result ? 'click' : 'start', onclick: start }, result ? null : icon('play'), result ? 'See results' : running ? 'Continue' : 'Play'),
        running ? trail(running.rounds.filter((r) => r.done).length) : el('p.tip', {}, result ? `You scored ${number(result.score)} today.` : '7 categories, 25 seconds each. Unusual answers score more.'),
        el('nav.modes', { 'aria-label': 'Other ways to play' }, mode('#/unlimited', 'Unlimited'), mode('#/practice', 'Practice'), mode('#/archive', 'Past days')),
        el('div.menu-foot', {}, online,
          streak ? el('p', {}, `${plural(streak, 'day')} streak`) : null,
          ratedGames().length ? el('a', { href: '#/stats' }, emblem(rank.index), rank.name) : null))),
    el('div.below', {},
      el('div.columns', {},
        el('section', {}, el('h2', {}, 'Today’s leaderboard'),
          leaderboard(day, { limit: 5, empty: 'Nobody has finished today’s challenge yet. You could be first.' })),
        el('section', {}, el('h2', {}, 'What answers are worth'), rarityTable(), el('p', {}, el('a', { href: '#/faq' }, 'How it all works')))),
      el('footer.home-foot', {},
        el('a.secondary', { href: OWNER.site, target: '_blank', rel: 'noopener' }, 'Check out more', el('span.sr', {}, ' from Xenfulz (opens in a new tab)')),
        legalLinks())));
  return { view, stop: 0, leave: () => { clearInterval(timer); stopOnline(); } };
}
