// Everything the game remembers on this device.
const KEY = 'jungle-save-v1';
const VERSION = 3;

const defaults = () => ({
  version: VERSION,
  settings: { muted: false, ambientOn: true, ambient: 0.2, ui: 0.5, game: 0.6, calm: false },
  player: null,
  account: null, // signed in with Google: { synced, revision }
  briefed: false,
  sessions: {}, // games in progress: daily, unlimited, practice
  results: {}, // finished daily challenges, by day number
  unlimited: { sets: [], older: { games: 0, score: 0, best: 0 }, bestRun: null, run: null, recent: [] },
  last: {}, // the latest finished Unlimited set or replayed day, for its results page
  gems: {}, // question id -> when it was first found
  bests: {}, // question id -> best score in that category, in any mode
  bestSkill: 0,
  reports: [],
  avatar: 'monkey.natural', // party character and colour: see core/avatars.js
  partyName: '',
  partyWins: 0,
  lastPartyWin: '', // so one win can't count twice
});

let state = read();
function read() {
  const fresh = defaults();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved || typeof saved !== 'object') return fresh;
    // Version 1 had a single on/off sound switch, off by default. Sound now has its own settings.
    const settings = saved.version >= 2 ? saved.settings : { calm: Boolean(saved.settings?.calm) };
    // Version 2 started the jungle sounds at 45%, which was too loud. Volumes people chose are kept.
    if (saved.version === 2 && settings?.ambient === 0.45) settings.ambient = fresh.settings.ambient;
    return {
      ...fresh, ...saved, version: saved.version ?? 1,
      settings: { ...fresh.settings, ...settings },
      unlimited: { ...fresh.unlimited, ...saved.unlimited },
    };
  } catch { return fresh; }
}

export const store = {
  VERSION,
  get: () => state,
  update(change) {
    change(state);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode or full: keep playing from memory */ }
  },
  /** Starts again as a new player, for signing out. Sound and display settings stay. */
  reset() { this.update(() => { state = { ...defaults(), settings: state.settings, briefed: state.briefed }; }); },
  /** Picks up changes made in another tab. */
  reload() { state = read(); },
  player() {
    if (!state.player) {
      const id = () => (crypto.randomUUID?.() ?? [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''));
      this.update((s) => { s.player = { id: id(), secret: id(), name: '' }; });
    }
    return state.player;
  },
};

window.addEventListener('storage', (e) => { if (e.key === KEY) store.reload(); });
