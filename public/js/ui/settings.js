import { store } from '../store.js';
import { api } from '../api.js';
import { applyLevels, onChange, status, unlock } from '../audio/engine.js';
import { game, ui } from '../audio/effects.js';
import { el, icon } from './dom.js';
import { openDialog } from './shell.js';
import { accountSection } from './account.js';
import { legalLinks } from './legal.js';

const set = (key, value) => { store.update((s) => { s.settings[key] = value; }); applyLevels(); };

/** The speaker button in the top bar. It never claims sound is playing when the browser is blocking it. */
export function soundButton() {
  const button = el('button.icon-button', { type: 'button', 'data-sound': 'none' });
  let waiting = false;
  button.addEventListener('pointerdown', () => { waiting = status() === 'waiting'; }, true);
  button.addEventListener('click', () => {
    // If the browser was holding sound back, this click has just started it. Don't mute it again.
    if (waiting) { waiting = false; ui.click(); return; }
    setMuted(!store.get().settings.muted);
  });
  const paint = () => {
    const now = status();
    button.replaceChildren(icon({ on: 'soundOn', muted: 'soundOff', waiting: 'soundWaiting' }[now]));
    const label = { on: 'Mute all sound', muted: 'Turn sound on', waiting: 'Start sound. Your browser waits for a click first' }[now];
    button.setAttribute('aria-label', label);
    button.title = label;
  };
  const stop = onChange(() => { if (button.isConnected) paint(); else if (button.wasShown) stop(); });
  paint();
  requestAnimationFrame(() => { button.wasShown = true; });
  return button;
}

function setMuted(muted) {
  if (muted) ui.back();
  set('muted', muted);
  if (!muted) { unlock(); ui.click(); }
}

function slider(key, label, hint, preview) {
  const value = el('output', {});
  const show = () => { value.textContent = Math.round(store.get().settings[key] * 100) + '%'; };
  const input = el('input', {
    type: 'range', id: 'volume-' + key, min: 0, max: 100, step: 5, value: Math.round(store.get().settings[key] * 100),
    oninput: () => { set(key, input.valueAsNumber / 100); show(); preview?.(); },
  });
  show();
  return el('div.volume', {}, el('label', { for: 'volume-' + key }, label, el('small', {}, hint)), value, input);
}

function toggle(label, hint, on, change) {
  return el('label.switch', {}, el('span', {}, label, hint ? el('small', {}, hint) : null),
    el('input', { type: 'checkbox', checked: on, onchange: (e) => change(e.target.checked) }));
}

export function openSettings(applyCalm) {
  const { settings } = store.get();
  const note = el('p.quiet', { role: 'status' });
  const ambient = slider('ambient', 'Ambient volume', 'Water, wind, insects and birds');
  const channels = el('div.channels', {},
    toggle('Ambient jungle sounds', null, settings.ambientOn, (on) => { set('ambientOn', on); paint(); }), ambient,
    slider('ui', 'Interface volume', 'Buttons and menus', () => ui.click()),
    slider('game', 'Gameplay volume', 'Answers, GEMs and the timer', () => game.accepted(1)));
  const paint = () => {
    const s = store.get().settings;
    ambient.classList.toggle('off', !s.ambientOn);
    channels.classList.toggle('off', s.muted);
    note.textContent = { muted: 'All sound is off. Your volumes are kept.', waiting: 'Your browser is holding sound back until you click or press a key.', on: '' }[status()];
  };
  const stop = onChange(paint);
  paint();
  openDialog('Settings', el('div.stack', {},
    el('section.stack', {}, el('h3', {}, 'Sound'),
      toggle('All sound', null, !settings.muted, (on) => { setMuted(!on); }), note, channels),
    el('section.stack', {}, el('h3', {}, 'Display'),
      toggle('Less movement', 'Holds the jungle still and skips animations', settings.calm, (on) => { set('calm', on); applyCalm(); })),
    el('section.stack', {}, el('h3', {}, 'Leaderboard'), nameForm()),
    accountSection(),
    el('section', {}, legalLinks())), { onclose: stop });
}

export function nameForm(done, button = 'Save') {
  const input = el('input', { id: 'player-name', maxlength: 16, autocomplete: 'nickname', value: store.player().name, placeholder: 'Explorer' });
  const { taken } = store.player();
  const message = el('p.quiet', { role: 'status' }, taken ? `Someone already has the name “${taken}”. Please pick another.` : null);
  return el('form.name-form', {
    onsubmit: async (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (name.length < 2) { message.textContent = 'Use at least 2 letters or numbers.'; return; }
      const res = await api.rename(name);
      if (res.error && res.status !== 404) { message.textContent = res.error; return; }
      store.update((s) => { s.player.name = res.name ?? name; delete s.player.taken; });
      message.textContent = 'Name saved.';
      done?.();
    },
  }, el('label', { for: 'player-name' }, 'Your name on the leaderboard'), el('div.field-row', {}, input, el('button.secondary', { type: 'submit' }, button)), message);
}
