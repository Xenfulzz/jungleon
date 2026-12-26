import { RULES } from '../config.js';
import { SUBJECTS } from '../data/index.js';
import { pointsFor } from '../core/scoring.js';
import { Session, endRun, startPractice } from '../session.js';
import { store } from '../store.js';
import { game as sound } from '../audio/effects.js';
import { announce, el, number, plural } from './dom.js';
import { burst, isCalm, topBar, trail } from './shell.js';
import { answerChip, roundReview } from './review.js';

const MODES = { daily: 'Daily Challenge', unlimited: 'Unlimited', practice: 'Practice' };

export function game({ go, play, jungle, args }) {
  const mode = args[0];
  const session = Session.load(mode);
  if (!session) { queueMicrotask(() => go('', { replace: true })); return { view: el('div') }; }
  const total = session.questions.length;
  let phase = '';
  let lastSecond = 0;
  let timer;
  let drain;

  const label = session.day ? (mode === 'daily' ? `Daily #${session.day}` : `Replay #${session.day}`) : MODES[mode];
  const progress = el('div.progress');
  const score = el('b.num');
  const time = el('span.time.num', { 'aria-hidden': 'true' });
  const bar = el('span.bar-fill');
  const prompt = el('h1.prompt');
  const input = el('input', { id: 'answer', type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send', maxlength: 60, placeholder: 'Type an answer', 'aria-label': 'Your answer' });
  const submit = el('button.primary', { type: 'submit', 'data-sound': 'submit' }, 'Submit');
  const feedback = el('p.feedback', { role: 'status' });
  const found = el('ul.found', { 'aria-label': 'Accepted answers' });
  const roundScore = el('b.num');
  const card = el('div.round-card', { 'aria-hidden': 'true' });
  const review = el('section.panel.review', { hidden: true });

  // Tapping Submit mustn't close a phone's keyboard.
  submit.addEventListener('pointerdown', (e) => e.preventDefault());
  const panel = el('section.panel', {},
    el('div.panel-head', {}, prompt, time), el('div.bar', { 'aria-hidden': 'true' }, bar),
    el('form.answer', { onsubmit: (e) => { e.preventDefault(); send(); } }, input, submit), feedback,
    el('div.found-head', {}, el('span', {}, 'This round'), roundScore), found);
  const view = el('div.game', {}, topBar({ nav: false }),
    el('main.play', { id: 'main' },
      el('div.play-head', {}, progress, el('p.total', {}, el('span', {}, 'Score '), score)),
      el('div.stage', {}, panel, card), review));

  const chipFor = (answer) => answerChip({ name: answer.name, points: pointsFor(answer), gem: answer.gem });

  function say(text, kind) {
    feedback.textContent = text;
    feedback.className = 'feedback ' + kind;
    void feedback.offsetWidth; // restarts the little nudge animation
    feedback.classList.add('show');
  }

  function send() {
    if (phase !== 'play' || session.position().phase !== 'play') return;
    const text = input.value.trim();
    const result = session.submit(text);
    if (result.status === 'empty') return;
    input.value = '';
    input.focus();
    if (result.status === 'accepted') {
      const { answer, points } = result;
      const spelling = result.fixed ? ' (spelling fixed)' : '';
      const chip = chipFor(answer);
      found.prepend(chip);
      paintScore();
      floatPoints(points, answer.gem);
      if (answer.gem) {
        say(`GEM found! ${answer.name}${spelling}, +${points}`, 'gem');
        burst(chip, { count: 20, reach: 130 });
        sound.gem();
      } else {
        say(`${answer.name}${spelling}: ${RULES.levels[answer.level].name.toLowerCase()}, +${points}`, 'good');
        if (answer.level === 3) burst(chip, { count: 8, reach: 55, colors: ['#f0a98a', '#f6f0d8'] });
        sound.accepted(answer.level);
      }
    } else if (result.status === 'duplicate') {
      say(`You already have ${result.answer.name}`, 'again');
      sound.duplicate();
    } else {
      say(`“${text}” isn’t on the list`, 'miss');
      sound.wrong();
    }
  }

  /** "+150" drifting up from the round score. */
  function floatPoints(points, gem) {
    if (isCalm()) return;
    const pop = el(`span.points-pop.num${gem ? '.gem' : ''}`, { 'aria-hidden': 'true' }, '+' + points);
    pop.addEventListener('animationend', () => pop.remove());
    roundScore.parentElement.append(pop);
  }

  function paintScore() {
    score.textContent = number(session.score);
    roundScore.textContent = number(session.round.score);
  }

  function showRound() {
    const i = session.index;
    jungle.walkTo(Math.min(7, i + 1));
    progress.replaceChildren(...(total > 1 ? [trail(i, i, total)] : []), el('span', {}, total > 1 ? `${label}, round ${i + 1} of ${total}` : label));
    prompt.textContent = session.question.prompt;
    found.replaceChildren(...session.round.found.map((n) => chipFor(session.question.answers[n])).reverse());
    feedback.textContent = '';
    card.replaceChildren(
      el('p.pixel.round-name', {}, total === 1 ? 'Get ready' : i === total - 1 ? 'Final round' : `Round ${i + 1}`),
      el('p', {}, SUBJECTS[session.question.subject]));
    paintScore();
  }

  function setPhase(at) {
    const was = phase;
    phase = at.phase;
    view.classList.toggle('is-intro', phase === 'intro');
    view.classList.toggle('is-review', phase === 'over');
    if (phase === 'over') return endRound(was);
    input.value = '';
    if (phase === 'intro') sound.round();
    else {
      announce(`${prompt.textContent}. ${RULES.roundMs / 1000} seconds.`);
      // One smooth animation the browser runs by itself, rather than a nudge ten times a second.
      drain?.cancel();
      drain = bar.animate([{ transform: `scaleX(${at.left / RULES.roundMs})` }, { transform: 'scaleX(0)' }], { duration: at.left, fill: 'forwards' });
    }
    if (document.activeElement !== input && !document.querySelector('dialog[open]')) input.focus({ preventScroll: true });
    return undefined;
  }

  function tick() {
    const at = session.position();
    if (at.phase !== phase) setPhase(at);
    if (at.phase !== 'play') return;
    const seconds = Math.ceil(at.left / 1000);
    if (seconds === lastSecond) return;
    lastSecond = seconds;
    time.textContent = seconds;
    panel.classList.toggle('low', seconds <= 5);
    if (seconds <= 5) sound.tick();
    if (seconds === 10 || seconds === 5) announce(`${seconds} seconds left`);
  }

  // ---------- Between rounds ----------

  function endRound(was) {
    clearInterval(timer);
    if (was === 'play') { session.settle(input.value); sound.timeUp(); }
    input.blur();
    session.endRound();
    paintScore();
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
    lastSecond = 0;
    // Focus straight away, inside the click that started the round, so phones open the keyboard.
    input.focus({ preventScroll: true });
    timer = setInterval(tick, 100);
    tick();
  }

  // Keep the cursor in the answer box: stray clicks don't take it away, and typing brings it back.
  view.addEventListener('pointerdown', (e) => { if (phase !== 'over' && !e.target.closest('button, a, input, .found')) e.preventDefault(); });
  const onKey = (e) => {
    if (phase !== 'over' && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input, button, a, dialog')) input.focus({ preventScroll: true });
  };
  const onShow = () => { if (!document.hidden && phase !== 'over') tick(); };
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onShow);
  return {
    view,
    ready: () => { showRound(); run(); },
    leave: () => { clearInterval(timer); document.removeEventListener('visibilitychange', onShow); document.removeEventListener('keydown', onKey); },
  };
}
