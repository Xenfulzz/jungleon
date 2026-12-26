import { sprite } from './pixels.js';

const TOUCAN = { k: '#12211f', d: '#243633', w: '#f2ecd3', o: '#e0a24a', y: '#edc873', r: '#b9573f', b: '#8ac7bf', f: '#5d7a70' };
const toucanRows = [
  '....kkkk........',
  '...kkkkkkoooo...',
  '..kkwbkkoyyyooo.',
  '..kwwwkkkooooook',
  '..kwwwk....oook.',
  '.kkwwkk.........',
  '.kdkkkk.........',
  'kddkkkk.........',
  'kddkkk..........',
  'kkdkkk..........',
  '.kkrrf..........',
  '.kk.f.f.........',
  'kk..............',
  'kk..............',
];
const blinkRows = toucanRows.map((r, i) => (i === 2 ? '..kwkkkkoyyyooo.' : r));

const SLOTH = { b: '#8d7a5c', d: '#5f523f', l: '#cbbd97', k: '#241f19', g: '#6f7f55' };
const slothRows = [
  '.d..........d...',
  '.dd........dd...',
  '..bd......db....',
  '..bbd....dbb....',
  '...bbbbbbbbb....',
  '..llbbgbbbbbb...',
  '.lkklbbbbgbbb...',
  '.llkllbbbbbbb...',
  '.lkklbbbbbbb....',
  '..llbbbbbb......',
];

const BUTTERFLY = { a: '#8fd0c6', b: '#4c9c97', k: '#16302c' };

const EXPLORER = { h: '#c8a468', H: '#8f7142', s: '#e3bd94', t: '#e9e3c8', g: '#5f8a63', p: '#7a6142', b: '#3a2f22', k: '#1b2a26', r: '#a4593f' };
const explorerRows = (step) => [
  '...hhhh...',
  '...hHHh...',
  '.hhhhhhhh.',
  '...ssks...',
  '...ssss...',
  '.gttttt...',
  '.gttrtts..',
  '.gttttt...',
  '..pppp....',
  ...(step ? ['..pp.pp...', '.bb...bb..'] : ['...pppp...', '...bbbb...']),
];

export const makeSprites = () => ({
  toucan: [sprite(toucanRows, TOUCAN), sprite(blinkRows, TOUCAN)],
  sloth: sprite(slothRows, SLOTH),
  butterfly: [
    sprite(['aa.k.aa', 'abakaba', '.abkba.', '..aka..'], BUTTERFLY),
    sprite(['.a.k.a.', '.bakab.', '..bkb..', '..aka..'], BUTTERFLY),
  ],
  explorer: [sprite(explorerRows(false), EXPLORER), sprite(explorerRows(true), EXPLORER)],
});
