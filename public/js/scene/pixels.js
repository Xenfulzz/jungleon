// Small drawing kit for low-resolution pixel art on a canvas.
import { seededRandom } from '../core/daily.js';

export const random = seededRandom;

export function surface(w, h) {
  const wide = Math.max(1, Math.round(w));
  const high = Math.max(1, Math.round(h));
  // The jungle is drawn on a background thread, where there is no document.
  const canvas = globalThis.document ? Object.assign(document.createElement('canvas'), { width: wide, height: high }) : new OffscreenCanvas(wide, high);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx, w: canvas.width, h: canvas.height };
}

export const dot = (ctx, x, y, color) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };

export function disc(ctx, cx, cy, r, color, squash = 1) {
  ctx.fillStyle = color;
  const ry = Math.max(1, r * squash);
  for (let y = -Math.floor(ry); y <= ry; y++) {
    const half = Math.round(r * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2)));
    ctx.fillRect(Math.round(cx) - half, Math.round(cy) + y, half * 2 + 1, 1);
  }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const dither = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

/** A leafy mass, lit from above: dark base, mid tone, then scattered highlights. */
export function foliage(ctx, rnd, cx, cy, rx, ry, [dark, mid, light], density = 1) {
  const n = Math.max(5, Math.round((rx + ry) * 0.7 * density));
  const spots = Array.from({ length: n }, () => {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd());
    return [cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, 2 + rnd() * Math.min(rx, ry) * 0.38];
  });
  for (const [x, y, r] of spots) disc(ctx, x, y + 1, r + 1, dark, 0.8);
  if (mid) for (const [x, y, r] of spots) if (y < cy + ry * 0.45) disc(ctx, x - r * 0.2, y - r * 0.35, r * 0.7, mid, 0.7);
  if (light) {
    for (const [x, y, r] of spots) {
      if (y > cy + ry * 0.1) continue;
      for (let i = 0; i < r * 1.6; i++) {
        ctx.fillStyle = light;
        ctx.fillRect(Math.round(x + (rnd() - 0.6) * r * 1.4), Math.round(y - r * 0.4 + (rnd() - 0.6) * r), 1 + (rnd() > 0.5), 1);
      }
    }
  }
}

/**
 * One big leaf that arches away from its stem.
 * split: 0 smooth (banana), 1 deep cuts (monstera), 2 feathered (palm)
 */
export function leaf(ctx, x0, y0, angle, length, width, bend, [dark, mid, light], split = 0) {
  let x = x0;
  let y = y0;
  let a = angle;
  const steps = Math.ceil(length * 1.5);
  const cells = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const half = width * Math.sin(Math.PI * Math.min(1, t ** 0.75 * 0.96 + 0.04)) * 0.5;
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    for (let s = -half; s <= half; s += 0.6) {
      const edge = half ? Math.abs(s) / half : 0;
      const along = Math.floor(t * (split === 2 ? length / 2.2 : 9) + edge * (split === 2 ? 1.4 : 1.2));
      if (split === 1 && along % 2 && edge > 0.42 && t > 0.15) continue;
      if (split === 2 && along % 2 && edge > 0.12) continue;
      const lit = ny * s < 0 || (nx * s < 0 && Math.abs(ny) < 0.3);
      cells.push([x + nx * s, y + ny * s, edge < 0.12 ? light : lit ? mid : dark]);
    }
    x += Math.cos(a) * (length / steps);
    y += Math.sin(a) * (length / steps);
    a += bend / steps;
  }
  for (const [cx, cy, c] of cells) dot(ctx, cx, cy, c);
}

/** A hanging vine with small leaves. */
export function vine(ctx, rnd, x, y, length, [stem, leafColor], sway = 0) {
  for (let i = 0; i < length; i++) {
    const vx = x + Math.sin(i * 0.12 + x) * 1.4 + sway * (i / length) ** 2;
    dot(ctx, vx, y + i, stem);
    if (rnd() < 0.3) {
      const side = rnd() < 0.5 ? -1 : 1;
      ctx.fillStyle = leafColor;
      ctx.fillRect(Math.round(vx) + (side < 0 ? -2 : 1), y + i, 2, 1);
      ctx.fillRect(Math.round(vx) + (side < 0 ? -2 : 1), y + i + 1, 1 + (rnd() > 0.5), 1);
    }
  }
}

/** A tree trunk with bark texture and roots that flare at the base. */
export function trunk(ctx, rnd, x, top, base, width, [dark, mid, light], roots = 1) {
  for (let y = top; y < base; y++) {
    const fromBase = base - y;
    const flare = roots * width * 0.9 * Math.exp(-fromBase / (width * 0.75 + 2));
    const wobble = Math.sin(y * 0.05 + x) * width * 0.06;
    const left = Math.round(x - width / 2 - flare + wobble);
    const w = Math.round(width + flare * 2);
    ctx.fillStyle = dark;
    ctx.fillRect(left, y, w, 1);
    if (mid) { ctx.fillStyle = mid; ctx.fillRect(left + Math.round(w * 0.18), y, Math.round(w * 0.42), 1); }
    if (light && (y + Math.floor(x)) % 9 < 6) { ctx.fillStyle = light; ctx.fillRect(left + Math.round(w * 0.24), y, Math.max(1, Math.round(w * 0.1)), 1); }
  }
  if (mid) {
    for (let i = 0; i < (base - top) * width * 0.02; i++) {
      ctx.fillStyle = dark;
      ctx.fillRect(Math.round(x - width * 0.3 + rnd() * width * 0.5), Math.round(top + rnd() * (base - top)), 1, 2 + Math.floor(rnd() * 5));
    }
  }
}

/** Turns rows of characters into a sprite. "." is transparent. */
export function sprite(rows, palette) {
  const s = surface(Math.max(...rows.map((r) => r.length)), rows.length);
  rows.forEach((row, y) => [...row].forEach((c, x) => palette[c] && dot(s.ctx, x, y, palette[c])));
  return s.canvas;
}
