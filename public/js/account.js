// Being signed in with Google, and keeping progress the same on every device.
import { api } from './api.js';
import { GOOGLE_CLIENT_ID } from './config.js';
import { mergeProgress, progressOf } from './core/progress.js';
import { store } from './store.js';

const OVERLAP = 60_000; // send the last minute again, in case something was saved mid-sync
const listeners = new Set();
let running = null;
let again = false;

let connected = false;
export const serverFound = () => { connected = true; };
export const isConnected = () => connected;
/** Signing in needs a client ID and the game's server, so it's never offered where it can't work. */
export const canSignIn = () => Boolean(GOOGLE_CLIENT_ID) && (connected || signedIn());
export const signedIn = () => Boolean(store.get().account);
/** Calls back when progress arrives from another device, or the player signs in or out. */
export const onAccount = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const changed = () => listeners.forEach((fn) => fn());

export async function signIn(credential) {
  const res = await api.google(credential);
  if (!res.playerId) return res;
  store.update((s) => {
    s.player = { ...s.player, id: res.playerId, name: res.name };
    s.account = { synced: 0, revision: null };
  });
  await sync();
  changed();
  return res;
}

/** Sends what's new here and fetches what's new elsewhere. Safe to call at any time. */
export function sync() {
  if (!signedIn()) return Promise.resolve(true);
  if (running) { again = true; return running; }
  running = run().finally(() => {
    running = null;
    if (again) { again = false; return sync(); }
  });
  return running;
}

async function run() {
  const { account } = store.get();
  const started = Date.now();
  const res = await api.sync({ revision: account.revision, changes: progressOf(store.get(), account.synced && account.synced - OVERLAP) });
  if (res.status === 403 || res.status === 404) { // signed out or deleted from another device
    store.update((s) => { s.account = null; s.player = null; });
    store.player();
    changed();
    return false;
  }
  if (res.revision === undefined || !signedIn()) return false;
  store.update((s) => {
    if (res.progress) {
      const merged = mergeProgress(progressOf(s), res.progress);
      Object.assign(s, { results: merged.results, gems: merged.gems, bests: merged.bests, bestSkill: merged.bestSkill });
      Object.assign(s.unlimited, merged.unlimited);
    }
    // If the server has gone back to an older copy, send everything next time.
    s.account = { synced: res.revision < (account.revision ?? 0) ? 0 : started, revision: res.revision };
    s.player.name = res.name;
  });
  if (res.progress) changed();
  return true;
}

export async function signOut() {
  if (!await sync()) return { error: 'Your latest progress couldn’t be saved, so you’re still signed in. Check your connection and try again.' };
  const res = await api.signOut();
  if (!res.ok) return { error: res.error ?? 'The game server can’t be reached. Please try again.' };
  forget();
  return res;
}

export async function deleteAccount() {
  const res = await api.deleteAccount();
  if (!res.ok) return { error: res.error ?? 'The game server can’t be reached. Please try again.' };
  forget();
  return res;
}

function forget() {
  window.google?.accounts.id.disableAutoSelect();
  store.reset();
  store.player();
}
