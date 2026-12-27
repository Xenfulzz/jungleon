// The one place to change the game's name, rules and launch date.
export const GAME = {
  name: 'JUNGLEON', // Letters A-Z only: the logo is drawn from pixels (see ui/logo.js)
  tagline: 'The daily category challenge',
  // Challenge #1. Changing this renumbers every challenge.
  launchDate: '2026-12-26',
};

export const RULES = {
  rounds: 7,
  roundMs: 25_000,
  introMs: 3_200, // the "round 3 of 7" card shown before each category
  levels: [
    { name: 'Common', points: 100 },
    { name: 'Uncommon', points: 150 },
    { name: 'Rare', points: 200 },
    { name: 'Very rare', points: 300 },
  ],
  gemPoints: 500, // one hand-picked answer per category
  mix: { E: 2, M: 3, H: 2 }, // easy, medium, difficult prompts per day
  noRepeatDays: 24, // a prompt can't return within this many days
  heldBackDays: 7, // coming daily categories are kept out of Unlimited and Practice for this long
};

// Turns on "Sign in with Google". Paste your web client ID between the quotes: the README shows how
// to get one. It is meant to be public. Never put a client SECRET here: the game doesn't need it.
export const GOOGLE_CLIENT_ID = '1054037924694-illtdspt6me8lc8me1j94ucbnucq27rn.apps.googleusercontent.com';

// The website and the game server can live in different places: the site on GitHub Pages, the server on Railway.
// Paste the server's address into url, like 'https://something.up.railway.app'. Left empty, the site plays without one.
export const SERVER = {
  url: 'https://jungleon-production.up.railway.app',
  sites: ['https://jungleon.xyz', 'https://www.jungleon.xyz'], // the only websites that use it, and that it answers
};

// Shown on the privacy, terms and safety pages. Fill both in before going online.
export const OWNER = {
  name: '', // you, or your company
  email: 'xenfulzbusiness@gmail.com', // a public address players can write to
  site: 'https://xenfulz.dev/', // where the "Check out more" button goes
};

// Ranks and the skill rating (0 to 1000) that earns them. See core/rating.js.
export const RANKS = [
  { name: 'Explorer', from: 0 },
  { name: 'Scout', from: 220 },
  { name: 'Tracker', from: 340 },
  { name: 'Ranger', from: 460 },
  { name: 'Pathfinder', from: 580 },
  { name: 'Master of the Wild', from: 700 },
  { name: 'Jungle Legend', from: 800 },
];
