// Party characters and their colours. Both are only for show, so the browser decides what's unlocked.
// Characters come from playing well; colours come from streaks. Nothing is ever lost once earned.
import { RANKS } from '../config.js';

export const CHARACTERS = [
  { id: 'monkey', name: 'Monkey' },
  { id: 'parrot', name: 'Parrot' },
  { id: 'frog', name: 'Frog' },
  { id: 'toucan', name: 'Toucan', how: 'Finish 3 games', of: 3, has: (s) => s.played },
  { id: 'sloth', name: 'Sloth', how: 'Finish 10 games', of: 10, has: (s) => s.played },
  { id: 'snake', name: 'Snake', how: 'Find 5 GEMs', of: 5, has: (s) => s.gems },
  { id: 'owl', name: 'Owl', how: 'Find 15 very rare answers', of: 15, has: (s) => s.rare },
  { id: 'crocodile', name: 'Crocodile', how: 'Win a party', of: 1, has: (s) => s.wins },
  { id: 'jaguar', name: 'Jaguar', how: `Reach the rank of ${RANKS[3].name}`, of: RANKS[3].from, has: (s) => s.skill },
];
export const COLOURS = [
  { id: 'natural', name: 'Natural' },
  { id: 'sunset', name: 'Sunset', how: 'Reach a 3-day streak', of: 3, has: (s) => s.longest },
  { id: 'frost', name: 'Frost', how: 'Reach a 7-day streak', of: 7, has: (s) => s.longest },
  { id: 'midnight', name: 'Midnight', how: 'Reach a 14-day streak', of: 14, has: (s) => s.longest },
  { id: 'golden', name: 'Golden', how: 'Reach a 30-day streak', of: 30, has: (s) => s.longest },
];
export const isUnlocked = (item, stats) => !item.of || item.has(stats) >= item.of;

const valid = new Set(CHARACTERS.flatMap((c) => COLOURS.map((v) => `${c.id}.${v.id}`)));
/** An avatar is written "monkey.golden". Anything else becomes a plain monkey. */
export const cleanAvatar = (avatar) => (valid.has(avatar) ? avatar : 'monkey.natural');
