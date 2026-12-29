import { RULES } from '../config.js';
import { dayDate } from '../core/daily.js';
import { gameRating, rankFor, skillFrom } from '../core/rating.js';
import { currentStreak } from '../core/streak.js';
import { store } from '../store.js';
import { game as sound } from '../audio/effects.js';
import { inProgress, ratedGames, resultFor, sendResult, startReplay, startUnlimited, today } from '../session.js';
import { el, icon, longDate, number, plural } from './dom.js';
import { burst, isCalm, openDialog, stat, topBar } from './shell.js';
import { drawLogo } from './logo.js';
import { nameForm } from './settings.js';
import { leaderboard } from './leaderboard.js';
import { celebrateRank, emblem } from './ranks.js';
import { roundRow } from './review.js';
import { openShare } from './share.js';
import { untilNext } from './home.js';

const missing = (go) => { queueMicrotask(() => go('', { replace: true })); return { view: el('div') }; };

/** Results of a Daily Challenge: #/results/12 */
export function results({ go, jungle, args, reveal }) {
  const day = Number(args[0]);
  const result = resultFor(day);
  if (!result) return missing(go);
  if (inProgress('daily')?.day === day) store.update((s) => { delete s.sessions.daily; });
  const all = Object.values(store.get().results);
  const best = Math.max(...all.map((r) => r.score));
  const isBest = all.length > 1 && result.score > 0 && all.every((r) => r.day === day || r.score < result.score);
  const streak = currentStreak(all.map((r) => r.day), today());
  const board = leaderboard(day, { onload: () => drawJoin() }); // no button if there's no leaderboard to join
  const heading = el('h2', { tabindex: -1 }, 'Leaderboard');
  const spot = el('span'); // next to "Your seven rounds"
  const under = el('div'); // under the leaderboard
  const toBoard = () => { heading.scrollIntoView({ behavior: isCalm() ? 'auto' : 'smooth', block: 'start' }); heading.focus({ preventScroll: true }); };
  const joinButton = (text, onclick) => el('button.secondary.join', { type: 'button', onclick }, text, icon('arrow'));
  const join = () => {
    const dialog = openDialog('Join the leaderboard', el('div.stack', {}, el('p', {}, `Pick a name and your ${number(result.score)} points go on the board for this challenge. Everyone can see the name, so don’t use your real one.`),
      nameForm(async () => { dialog.close(); drawJoin(); await board.refresh(); toBoard(); }, 'Join')));
    dialog.querySelector('input').focus();
  };
  function drawJoin() {
    if (result.online === 'no') return;
    const named = Boolean(store.player().name);
    spot.replaceChildren(named ? joinButton('See leaderboard', toBoard) : joinButton('Join leaderboard', join));
    if (!named) under.replaceChildren(joinButton('Join leaderboard', join));
    else if (!under.querySelector('form')) under.replaceChildren(nameForm(() => board.refresh()));
  }
  const page = resultPage(result, {
    spot, title: `Daily Challenge #${day}`, subtitle: longDate(dayDate(day)), reveal,
    praise: isBest ? 'points, a new personal best' : 'points',
    actions: el('button.primary', { type: 'button', onclick: () => openShare(result, { title: `Daily Challenge #${day}`, extra: `${plural(streak, 'day')} streak` }, jungle) }, 'Share result'),
    stats: [stat('Personal best', number(best)), stat('Current streak', plural(streak, 'day'))],
    after: [
      el('section', {}, heading, board,
        result.online === 'no' ? el('p.quiet', {}, 'This result was played without a connection to the leaderboard, so it’s saved on this device only.') : under),
      el('p.next', {}, day === today() ? `Next challenge in ${untilNext()}. ` : '', 'Still hungry? ', el('a', { href: '#/unlimited' }, 'Play Unlimited'), ' or ', el('a', { href: '#/practice' }, 'practise a category'), '.'),
    ],
  });
  return { ...page, ready: () => { sendResult(day).then(() => board.refresh()); page.ready(); } };
}

/** Results of an Unlimited set or a replayed day: #/summary/unlimited or #/summary/practice */
export function summary({ go, play, jungle, args, reveal }) {
  const mode = args[0];
  const result = store.get().last[mode];
  if (!result) return missing(go);
  if (mode === 'practice') {
    return resultPage(result, {
      title: `Replay of challenge #${result.day}`, subtitle: 'Practice: this doesn’t change your streak, records or rank.', reveal, praise: 'points',
      actions: [el('button.primary', { type: 'button', 'data-sound': 'start', onclick: () => { startReplay(result.day); play('practice'); } }, 'Play it again'), el('a.secondary', { href: '#/archive' }, 'Past challenges')],
    });
  }
  const { sets, older, run, bestRun } = store.get().unlimited;
  const best = Math.max(older.best, ...sets.map((g) => g.score));
  return resultPage(result, {
    title: run ? `Unlimited, set ${run.sets}` : 'Unlimited', subtitle: run ? `Run total: ${number(run.score)} points over ${plural(run.sets, 'set')}` : 'Run ended', reveal,
    praise: result.score && result.score >= best && sets.length + older.games > 1 ? 'points, your best set' : 'points',
    actions: [
      el('button.primary', { type: 'button', 'data-sound': 'start', onclick: () => { startUnlimited(); play('unlimited'); } }, 'Keep going'),
      el('button.secondary', { type: 'button', onclick: () => openShare(result, { title: 'Unlimited', extra: run ? `${number(run.score)} in this run` : null }, jungle) }, 'Share'),
      el('a.secondary', { href: '#/unlimited', 'data-sound': 'back' }, 'Unlimited menu')],
    stats: [stat('Best set', number(best)), stat('Best run', number(bestRun?.score ?? 0))],
  });
}

function resultPage(result, { spot = null, title, subtitle, praise, actions, stats = [], after = [], reveal }) {
  const animate = reveal && !isCalm();
  const most = Math.max(1, ...result.rounds.map((r) => r.score));
  const best = result.rounds[result.best];
  const worst = result.rounds[result.worst];
  const rank = result.mode === 'practice' ? null : rankChange(result);
  const total = el('p.grand', {}, drawLogo(number(result.score)));
  const view = el(`div.page.results${animate ? '.reveal' : ''}`, {}, topBar(),
    el('main.sheet', { id: 'main', tabindex: -1 },
      el('header.result-head', {}, el('h1', {}, title), el('p.quiet', {}, subtitle), total, el('p', {}, praise), el('div.button-row', {}, actions)),
      el('dl.stats.wide', {},
        stat('Correct answers', number(result.correct)), stat('Accuracy', result.accuracy + '%'),
        stat(RULES.gemName, `${result.rounds.filter((r) => r.found.some((a) => a.gem)).length} of ${result.rounds.length}`), stats),
      rank?.line,
      el('p.best-worst', {}, result.score
        ? [el('span', {}, 'Best category: ', el('b', {}, best.prompt)), el('span', {}, 'Toughest: ', el('b', {}, worst.prompt))]
        : 'No answers landed this time. The rounds below show what would have counted.'),
      el('section', {}, el('div.rounds-head', {}, el('h2', {}, 'Your seven rounds'), spot), el('p.quiet', {}, 'Open a round to see its answers again.'), el('ol.round-list', {}, result.rounds.map((r, i) => roundRow(r, i, most)))),
      after));
  let stop = () => {};
  let moment;
  return { view, stop: 7, leave: () => { stop(); clearTimeout(moment); }, ready: () => {
    if (reveal) sound.complete();
    if (reveal && (rank?.up || rank?.first)) moment = setTimeout(() => celebrateRank(rank.index, rank.first), animate ? 3600 : 500);
    if (animate) stop = countUp(total, result.rounds.map((r) => r.score));
  } };
}

/** This set's rating, and what it did to the player's rank. */
function rankChange(result) {
  const games = ratedGames();
  const at = games.findIndex((g) => (g.at ?? g.finishedAt) === (result.at ?? result.finishedAt));
  if (at < 0) return null;
  const all = games.map((g) => gameRating(g.rounds));
  const after = skillFrom(all.slice(0, at + 1));
  const rank = rankFor(after);
  const before = rankFor(skillFrom(all.slice(0, at)));
  const up = at > 0 && rank.index > before.index;
  return { up, first: at === 0, index: rank.index, line: el(`div.rank-line${up ? '.up' : ''}`, {}, emblem(rank.index), el('p', {},
    el('b', {}, up ? `Promoted to ${rank.name}` : rank.name),
    el('span', {}, `This set rated ${number(all[at])} of 1,000. Your rating ${at ? 'is now' : 'starts at'} ${number(after)}. `, el('a', { href: '#/stats' }, 'See your rank')))) };
}

/** Adds the rounds to the total one at a time, in step with the rows appearing. */
function countUp(node, scores) {
  const perRound = 300;
  const began = performance.now() + 700;
  let frame;
  let last = -1;
  let shown = '';
  let drawn = 0;
  const step = (now) => {
    const t = Math.max(0, now - began) / perRound;
    const whole = Math.min(scores.length, Math.floor(t));
    const part = whole < scores.length ? scores[whole] * (t - whole) : 0;
    const sum = number(Math.round(scores.slice(0, whole).reduce((a, b) => a + b, 0) + part));
    if ((sum !== shown && now - drawn > 45) || whole === scores.length) { shown = sum; drawn = now; node.replaceChildren(drawLogo(sum)); }
    if (whole !== last && whole < scores.length) { last = whole; if (now > began) sound.count(whole); }
    if (whole < scores.length) frame = requestAnimationFrame(step);
    else burst(node, { count: 34, reach: 240, colors: ['#8dbd93', '#f6f0d8', '#8fe3d6', '#e5c99a'] });
  };
  node.replaceChildren(drawLogo('0'));
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}
