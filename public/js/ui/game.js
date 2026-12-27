import { RULES } from '../config.js';
import { Session, endRun, startPractice } from '../session.js';
import { store } from '../store.js';
import { game as sound } from '../audio/effects.js';
import { announce, el, number, plural } from './dom.js';
import { answerPanel, keepTyping } from './answer-panel.js';
import { burst, topBar, trail } from './shell.js';
import { roundReview } from './review.js';

const MODES = { daily: 'Daily Challenge', unlimited: 'Unlimited', practice: 'Practice' };

export function game({ go, play, jungle, args }) {
  const mode = args[0];
  const session = Session.load(mode);
  if (!session) { queueMicrotask(() => go('', { replace: true })); return { view: el('div') }; }
  const total = session.questions.length;
  let phase = '';
  let timer;

  const label = session.day ? (mode === 'daily' ? `Daily #${session.day}` : `Replay #${session.day}`) : MODES[mode];
  const progress = el('div.progress');
  const score = el('b.num');
  const review = el('section.panel.review', { hidden: true });

  const panel = answerPanel((text) => {
    if (phase !== 'play' || session.position().phase !== 'play') return null;
    const result = session.submit(text);
    score.textContent = number(session.score);
    return result;
  }, () => session.round.score);
  const { input } = panel;
  const view = el('div.game', {}, topBar({ nav: false }),
    el('main.play', { id: 'main' },
      el('div.play-head', {}, progress, el('p.total', {}, el('span', {}, 'Score '), score)),
      panel.stage, review));

  function showRound() {
    const i = session.index;
    jungle.walkTo(Math.min(7, i + 1));
    progress.replaceChildren(...(total > 1 ? [trail(i, i, total)] : []), el('span', {}, total > 1 ? `${label}, round ${i + 1} of ${total}` : label));
    panel.show(session.question, session.round.found.map((n) => session.question.answers[n]), total === 1 ? 'Get ready' : i === total - 1 ? 'Final round' : `Round ${i + 1}`);
    score.textContent = number(session.score);
  }

  function setPhase(at) {
    const was = phase;
    phase = at.phase;
    view.classList.toggle('is-intro', phase === 'intro');
    view.classList.toggle('is-review', phase === 'over');
    if (phase === 'over') return endRound(was);
    if (phase === 'intro') { sound.round(); panel.intro(at.left); } else panel.start(at.left);
    panel.focus();
    return undefined;
  }

  function tick() {
    const at = session.position();
    if (at.phase !== phase) setPhase(at);
    if (at.phase === 'play') panel.tick(at.left);
  }

  // ---------- Between rounds ----------

  function endRound(was) {
    clearInterval(timer);
    if (was === 'play') { session.settle(input.value); sound.timeUp(); }
    input.blur();
    session.endRound();
    score.textContent = number(session.score);
    const record = session.record();
    const heading = el('h1.prompt', { tabindex: -1 }, record.prompt);
    const isBest = record.score > 0 && session.previousBest !== undefined && record.score > (session.previousBest ?? 0);
    const best = store.get().bests[record.id]?.score ?? 0;
    review.replaceChildren(
      el('header.review-head', {},
        el('div', {}, el('p.quiet', {}, was === 'play' ? 'Time’s up' : 'Round over'), heading),
        el('p.round-total', {}, el('b.num', {}, number(record.score)), el('span', {}, 'points this round'),
          isBest && session.previousBest !== null ? el('small', {}, 'Your best in this category') : best > record.score ? el('small', {}, `Your best: ${number(best)}`) : null)),
      roundReview(record), actions());
    review.hidden = false;
    window.scrollTo(0, 0);
    heading.focus({ preventScroll: true });
    announce(`Time’s up. ${number(record.score)} points from ${plural(record.found.length, 'answer')}.`);
    if (record.found.some((a) => a.gem) && was === 'play') burst(review.querySelector('.gem-note'), { count: 16 });
    return undefined;
  }

  function actions() {
    const button = (text, kind, soundName, onclick) => el(`button.${kind}`, { type: 'button', 'data-sound': soundName, onclick }, text);
    const row = el('div.review-actions');
    if (!session.isLast) {
      if (mode === 'unlimited') row.append(button('End run', 'secondary', 'back', () => { endRun(); go('unlimited'); }));
      row.append(button('Next category', 'primary', 'next', next));
    } else if (total === 1) {
      const { id } = session.question;
      row.append(button('Choose another', 'secondary', 'back', () => { session.close(); go('practice'); }),
        button('Try again', 'primary', 'start', () => { startPractice(id); play('practice'); }));
    } else {
      row.append(button('See your results', 'primary', 'next', () => {
        session.close();
        go(mode === 'daily' ? 'results/' + session.day : 'summary/' + mode, { reveal: true, replace: true });
      }));
    }
    return row;
  }

  function next() {
    session.next();
    review.hidden = true;
    review.replaceChildren();
    window.scrollTo(0, 0);
    showRound();
    run();
  }

  function run() {
    clearInterval(timer);
    // Focus straight away, inside the click that started the round, so phones open the keyboard.
    input.focus({ preventScroll: true });
    timer = setInterval(tick, 100);
    tick();
  }

  const stopTyping = keepTyping(view, input, () => phase !== 'over');
  const onShow = () => { if (!document.hidden && phase !== 'over') tick(); };
  document.addEventListener('visibilitychange', onShow);
  return {
    view,
    ready: () => { showRound(); run(); },
    leave: () => { clearInterval(timer); document.removeEventListener('visibilitychange', onShow); stopTyping(); },
  };
}
