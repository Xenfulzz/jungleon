// Talks to the game server. If there isn't one, every call says so and the game carries on locally.
import { SERVER } from './config.js';
import { store } from './store.js';

// On the real website the server is somewhere else. On your own computer it's the one that sent the page.
const HOME = SERVER.sites.includes(globalThis.location?.origin) ? SERVER.url : '';

async function call(path, body) {
  try {
    const res = await fetch(HOME + '/api/' + path, {
      method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(6000),
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
    if (!res.headers.get('content-type')?.includes('json')) return { offline: true };
    const data = await res.json();
    return res.ok ? data : { error: data.error, status: res.status };
  } catch { return { offline: true }; }
}
const me = () => { const { id, secret } = store.player(); return { playerId: id, secret }; };

export const api = {
  status: () => call('status'),
  online: () => call('online', { playerId: store.player().id }),
  leaderboard: (day) => call(`leaderboard?day=${day}&player=${store.player().id}`),
  start: (day) => call('start', { ...me(), day, name: store.player().name }),
  finish: (day, rounds) => call('finish', { ...me(), day, rounds }),
  rename: (name) => call('name', { ...me(), name }),
  google: (credential) => call('account/google', { ...me(), credential }),
  sync: (data) => call('sync', { ...me(), ...data }),
  signOut: () => call('account/signout', me()),
  deleteAccount: () => call('account/delete', me()),
  parties: () => call('party/list'),
  party: (path, data) => call('party/' + path, { ...me(), ...data }),
  report: (questionId, answer, note) => call('report', { questionId, answer, note }),
};
