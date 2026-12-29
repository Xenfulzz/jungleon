import { GOOGLE_CLIENT_ID } from '../config.js';
import { canSignIn, deleteAccount, signIn, signOut, signedIn } from '../account.js';
import { inProgress } from '../session.js';
import { el } from './dom.js';

let library;
/** Google's own button is required. It is only fetched when someone opens this part of Settings. */
function loadGoogle() {
  library ??= new Promise((resolve, reject) => {
    const script = el('script', { src: 'https://accounts.google.com/gsi/client', async: true, onload: resolve, onerror: () => { library = null; script.remove(); reject(); } });
    document.head.append(script);
  });
  return library;
}

const restart = () => { location.hash = '#/'; location.reload(); };

/** The Account part of Settings, or nothing if Google sign-in hasn't been set up. */
export function accountSection() {
  if (!canSignIn()) return null;
  const body = el('div.stack');
  const note = el('p.quiet', { role: 'status' });
  const say = (text) => { note.textContent = text; };

  async function paintSignedOut() {
    const place = el('div.google-button');
    body.replaceChildren(el('p', {}, 'Keep your streak, rank, stats and collection on every device. Progress in this browser is added to your account.'), place);
    try { await loadGoogle(); } catch { return say('Google sign-in couldn’t load. Check your connection, or whether an ad blocker is stopping it.'); }
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: async ({ credential }) => {
        say('Signing in…');
        const res = await signIn(credential);
        if (!signedIn()) return say(res.error ?? 'The game server can’t be reached. Please try again.');
        paint();
        say(res.isNew ? 'You’re signed in. Your progress is saved.' : 'Welcome back. Your progress has been brought together.');
      },
    });
    window.google.accounts.id.renderButton(place, { theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'rectangular', width: Math.min(260, Math.floor(place.clientWidth) || 260) });
  }

  function paintSignedIn() {
    const ask = (text, label, action) => {
      const go = el('button.secondary', { type: 'button', onclick: async () => {
        go.disabled = true;
        const res = await action();
        if (res.ok) return restart();
        paint();
        say(res.error);
      } }, label);
      body.replaceChildren(el('p', {}, text), el('div.button-row', {}, go, el('button.secondary', { type: 'button', 'data-sound': 'back', onclick: paint }, 'Cancel')));
      go.focus();
    };
    const unfinished = inProgress('daily') || inProgress('unlimited') ? ' The game you’re in the middle of will be lost.' : '';
    body.replaceChildren(
      el('p', {}, 'You’re signed in with Google. Your progress is saved to your account.'),
      el('div.button-row', {},
        el('button.secondary', { type: 'button', onclick: () => ask(`Sign out? This browser goes back to a fresh start. Your progress stays in your account.${unfinished}`, 'Sign out', signOut) }, 'Sign out'),
        el('button.secondary', { type: 'button', onclick: () => ask('Delete your account? This permanently removes your scores, streaks, rank, stats and collection, here and on the leaderboard. It can’t be undone.', 'Delete everything', deleteAccount) }, 'Delete account')));
  }

  function paint() { say(''); if (signedIn()) paintSignedIn(); else paintSignedOut(); }
  paint();
  return el('section.stack', {}, el('h3', {}, 'Account'), body, note);
}
