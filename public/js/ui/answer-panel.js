// The category, timer and answer box. Used by the normal game and by parties.
import { RULES } from '../config.js';
import { pointsFor } from '../core/scoring.js';
import { SUBJECTS } from '../data/index.js';
import { game as sound } from '../audio/effects.js';
import { announce, el, number } from './dom.js';
import { burst, isCalm } from './shell.js';
import { answerChip } from './review.js';

/**
 * @param {(text: string) => object|null} submit marks an answer: { status, answer, points, fixed }, or null to ignore it
 * @param {() => number} roundPoints the score for this round so far
 */
export function answerPanel(submit, roundPoints) {
  let lastSecond = 0;
  let drain;
  let filling;
  const time = el('span.time.num', { 'aria-hidden': 'true' });
  const bar = el('span.bar-fill');
  const prompt = el('h1.prompt');
  const input = el('input', { id: 'answer', type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send', maxlength: 60, placeholder: 'Type an answer', 'aria-label': 'Your answer' });
  const button = el('button.primary', { type: 'submit', 'data-sound': 'submit' }, 'Submit');
  const feedback = el('p.feedback', { role: 'status' });
  const found = el('ul.found', { 'aria-label': 'Accepted answers' });
  const roundScore = el('b.num');
  const waitFill = el('i'); // the line under the round's name, so the wait before it doesn't look like a freeze
  const card = el('div.round-card', { 'aria-hidden': 'true' });

  // Tapping Submit mustn't close a phone's keyboard.
  button.addEventListener('pointerdown', (e) => e.preventDefault());
  const panel = el('section.panel', {},
    el('div.panel-head', {}, prompt, time), el('div.bar', { 'aria-hidden': 'true' }, bar),
    el('form.answer', { onsubmit: (e) => { e.preventDefault(); send(); } }, input, button), feedback,
    el('div.found-head', {}, el('span', {}, 'This round'), roundScore), found);

  const chipFor = (answer) => answerChip({ name: answer.name, points: pointsFor(answer), gem: answer.gem });

  function say(text, kind) {
    feedback.textContent = text;
    feedback.className = 'feedback ' + kind;
    void feedback.offsetWidth; // restarts the little nudge animation
    feedback.classList.add('show');
  }

  function send() {
    const text = input.value.trim();
    const result = submit(text);
    if (!result || result.status === 'empty') return;
    input.value = '';
    input.focus();
    if (result.status === 'accepted') {
      const { answer, points } = result;
      const spelling = result.fixed ? ' (spelling fixed)' : '';
      const chip = chipFor(answer);
      found.prepend(chip);
      roundScore.textContent = number(roundPoints());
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

  return {
    stage: el('div.stage', {}, panel, card),
    input,
    /** Shows a category, with any answers already given. `title` is for the card before it starts. */
    show(question, answers, title) {
      lastSecond = 0;
      input.value = '';
      prompt.textContent = question.prompt;
      found.replaceChildren(...answers.map(chipFor).reverse());
      feedback.textContent = '';
      roundScore.textContent = number(roundPoints());
      card.replaceChildren(el('p.pixel.round-name', {}, title), el('p', {}, SUBJECTS[question.subject]), el('span.wait-line', {}, waitFill));
    },
    /** Fills the line on the card before a round, with this many milliseconds left. */
    intro(left) {
      filling?.cancel();
      filling = waitFill.animate([{ transform: `scaleX(${1 - left / RULES.introMs})` }, { transform: 'scaleX(1)' }], { duration: left, fill: 'forwards' });
    },
    /** Starts the bar, with this many milliseconds left. */
    start(left) {
      input.value = '';
      announce(`${prompt.textContent}. ${RULES.roundMs / 1000} seconds.`);
      // One smooth animation the browser runs by itself, rather than a nudge ten times a second.
      drain?.cancel();
      drain = bar.animate([{ transform: `scaleX(${left / RULES.roundMs})` }, { transform: 'scaleX(0)' }], { duration: left, fill: 'forwards' });
    },
    /** Call often while playing. */
    tick(left) {
      const seconds = Math.ceil(left / 1000);
      if (seconds === lastSecond) return;
      lastSecond = seconds;
      time.textContent = seconds;
      panel.classList.toggle('low', seconds <= 5);
      if (seconds <= 5) sound.tick();
      if (seconds === 10 || seconds === 5) announce(`${seconds} seconds left`);
    },
    focus() { if (document.activeElement !== input && !document.querySelector('dialog[open]')) input.focus({ preventScroll: true }); },
  };
}

/** Keeps the cursor in the answer box: stray clicks don't take it away, and typing brings it back. Returns a way to stop. */
export function keepTyping(view, input, isPlaying) {
  view.addEventListener('pointerdown', (e) => { if (isPlaying() && !e.target.closest('button, a, input, .found')) e.preventDefault(); });
  const onKey = (e) => {
    if (isPlaying() && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input, button, a, dialog')) input.focus({ preventScroll: true });
  };
  document.addEventListener('keydown', onKey);
  return () => document.removeEventListener('keydown', onKey);
}
