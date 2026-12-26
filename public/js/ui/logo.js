// Draws the game's name from pixels, so changing GAME.name in config.js redraws the logo.
import { GAME } from '../config.js';
import { surface, dot, random, leaf } from '../scene/pixels.js';

const GLYPHS = {
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01111100001000010000100001000001111',
  D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000',
  G: '01111100001000010011100011000101111', H: '10001100011000111111100011000110001', I: '11111001000010000100001000010011111',
  J: '00111000100001000010100101001001100', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000', Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110',
  V: '10001100011000110001100010101000100', W: '10001100011000110101101011101110001', X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111', ' ': '0'.repeat(35),
  0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100110010001000011111', 3: '11110000010000101110000010000111110',
  4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110', 6: '01110100001000011110100011000101110', 7: '11111000010001000100010000100001000',
  8: '01110100011000101110100011000101110', 9: '01110100011000101111000010000101110', ',': '00000000000000000000001000010001000',
};
const CELL = 3;

export function drawLogo(text = GAME.name) {
  const letters = [...text.toUpperCase()].map((c) => GLYPHS[c] ?? GLYPHS[' ']);
  const pitch = 6 * CELL;
  const pad = 9;
  const s = surface(letters.length * pitch - CELL + pad * 2, 7 * CELL + pad * 2 + 2);
  const rnd = random('logo' + text);
  const filled = new Set();
  letters.forEach((bits, n) => {
    const lift = [0, 1, 0, -1][n % 4];
    [...bits].forEach((b, i) => {
      if (b !== '1') return;
      const gx = pad + n * pitch + (i % 5) * CELL;
      const gy = pad + lift + Math.floor(i / 5) * CELL;
      for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) filled.add((gy + y) * 1000 + gx + x);
    });
  });
  const has = (x, y) => filled.has(y * 1000 + x);
  const paint = (color, dx, dy) => filled.forEach((k) => dot(s.ctx, (k % 1000) + dx, Math.floor(k / 1000) + dy, color));
  for (let dy = -2; dy <= 5; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy > 3 ? dy - 3 : Math.min(dy, 0)) < 4) paint('#0b2421', dx, dy);
  for (let d = 3; d >= 1; d--) paint(d === 3 ? '#1f5a4a' : '#35795a', 0, d);
  filled.forEach((k) => {
    const x = k % 1000;
    const y = Math.floor(k / 1000);
    const low = (y - pad) / (7 * CELL);
    let c = low > 0.74 + rnd() * 0.12 ? '#b9d8b4' : low > 0.5 + rnd() * 0.12 ? '#dfe8c6' : '#f6f0d8';
    if (!has(x, y - 1)) c = '#fffdf0';
    dot(s.ctx, x, y, c);
  });
  // Moss creeping over the top edges, and a few leaves growing out of the letters
  filled.forEach((k) => {
    const x = k % 1000;
    const y = Math.floor(k / 1000);
    if (has(x, y - 1) || rnd() > 0.3) return;
    dot(s.ctx, x, y, '#7bb083');
    if (rnd() < 0.5) dot(s.ctx, x, y + 1, '#4a8f66');
  });
  const green = ['#1f5a4a', '#35795a', '#a5cf9a'];
  const right = s.w - pad;
  leaf(s.ctx, pad + 2, pad + 2, -2.5, 9, 6, 0.7, green, 0);
  leaf(s.ctx, pad + 3, pad + 1, -1.3, 8, 5, 0.8, green, 0);
  leaf(s.ctx, right - 2, s.h - pad - 3, 0.4, 9, 6, 0.8, green, 0);
  leaf(s.ctx, right - 4, s.h - pad - 1, 1.3, 7, 5, 0.6, green, 0);
  s.canvas.className = 'logo';
  s.canvas.style.setProperty('--w', s.w); // lets the CSS scale it by whole pixels
  s.canvas.setAttribute('role', 'img');
  s.canvas.setAttribute('aria-label', text);
  return s.canvas;
}
