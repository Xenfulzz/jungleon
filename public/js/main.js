import { canSignIn, onAccount, serverFound, sync } from './account.js';
import { api } from './api.js';
import { startCounting } from './online.js';
import { catchUp, inProgress, sendWaiting, setServerTime, startDaily, today } from './session.js';
import { scene } from './scene/start.js';
import { walkDeeper } from './audio/ambience.js';
import './audio/effects.js';
import { applySettings } from './ui/shell.js';
import { home } from './ui/home.js';
import { game } from './ui/game.js';
import { results, summary } from './ui/results.js';
import { archive, practice, unlimited } from './ui/modes.js';
import { stats } from './ui/stats.js';
import { faq } from './ui/faq.js';
import { party } from './ui/party.js';
import { privacy, safety, terms } from './ui/legal.js';

const screens = { '': home, play: game, results, summary, unlimited, practice, party, archive, history: archive, stats, faq, privacy, terms, safety };
const app = document.getElementById('app');
const jungle = {
  walkTo(stop, options) { scene.walkTo(stop, options); walkDeeper(stop); },
  snapshot: () => scene.snapshot(),
};
let current;
let shown; // the address on screen

function show({ reveal = false, behind = false } = {}) { // behind: redraw under an open window
  let [name, ...args] = location.hash.replace(/^#\/?/, '').split('/');
  catchUp();
  if (!screens[name] || (name === 'play' && !inProgress(args[0]))) { name = ''; history.replaceState(null, '', '#/'); }
  shown = location.hash;
  current?.leave?.();
  if (!behind) document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  document.body.dataset.view = name || 'home';
  current = screens[name]({ go, play, jungle, args, reveal });
  app.replaceChildren(current.view);
  window.scrollTo(0, 0);
  if (current.stop !== undefined) jungle.walkTo(current.stop, { instant: !reveal });
  current.ready?.();
  if (name && name !== 'play' && !behind) document.getElementById('main')?.focus({ preventScroll: true });
}

function go(path, { replace = false, ...options } = {}) {
  history[replace ? 'replaceState' : 'pushState'](null, '', '#/' + path);
  show(options);
}

/** Opens the game in progress for a mode. The daily starts here if it hasn't already. */
function play(mode) {
  if (mode === 'daily') startDaily();
  go('play/' + mode);
}

// Both fire together for some navigations. Draw once.
const onNavigate = () => { if (location.hash !== shown) show(); };
window.addEventListener('hashchange', onNavigate);
window.addEventListener('popstate', onNavigate);

applySettings(scene);
show();

api.status().then((res) => {
  if (!res.ok) return;
  serverFound();
  startCounting();
  setServerTime(res.now);
  const { view } = document.body.dataset;
  // These pages offer things that need the server: parties and signing in.
  if (view === 'home' || (canSignIn() && ['stats', 'faq', 'privacy'].includes(view))) show({ behind: Boolean(document.querySelector('dialog[open]')) });
  sendWaiting().then(sync);
});

// Show progress that arrives from another device, but never interrupt a game.
onAccount(() => {
  if (['home', 'stats', 'unlimited', 'practice', 'archive'].includes(document.body.dataset.view)) show({ behind: Boolean(document.querySelector('dialog[open]')) });
});

document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
