// How many people have the game open right now. The number comes from the server and is never made up:
// without a server there is no number, and nothing is shown.
import { api } from './api.js';
import { isConnected } from './account.js';

const EVERY = 30_000;
const listeners = new Set();
let count = 0;
let timer;

export const playersOnline = () => count;
export function onOnline(fn) { listeners.add(fn); return () => listeners.delete(fn); }

async function checkIn() {
  clearTimeout(timer);
  if (!isConnected() || document.hidden) return; // a tab nobody is looking at doesn't count
  const res = await api.online();
  count = res.online ?? 0;
  listeners.forEach((fn) => fn());
  clearTimeout(timer);
  timer = setTimeout(checkIn, EVERY);
}
/** Call once the server has answered. */
export const startCounting = () => { checkIn(); document.addEventListener('visibilitychange', checkIn); };
