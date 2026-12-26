// The living jungle behind every screen. Everything is drawn once, at low resolution, into
// layers. Each frame then only slides those layers around. It knows nothing about the page:
// see scene.js, which runs it on a background thread whenever the browser allows it.
import { random, surface, dot, disc, dither, foliage, leaf, vine, trunk } from './pixels.js';
import { makeSprites } from './sprites.js';

const SKY = ['#5f9484', '#76a792', '#90baa0', '#adcbae', '#c9dabb', '#e4e5c8', '#f2ecd2'];
const HAZE = ['#86b19b', '#92bba3'];
const FAR = ['#6b9c89', '#79a891', '#8ab69b'];
const MID = ['#3f7364', '#4c8370', '#639a7e'];
const NEAR_MID = ['#24544a', '#2f6656', '#4a8567'];
const TRUNK_NEAR = ['#0e2a27', '#17403a', '#2a5a4c'];
const LEAF_DARK = ['#0b2523', '#12352f', '#1d4c41'];
const LEAF_MID = ['#164239', '#1f5a4a', '#3b8061'];
const LEAF_BRIGHT = ['#245f4d', '#35795a', '#7bb083'];
const WATER = ['#5fa8a4', '#82c2ba', '#aadacd', '#e2f1df'];
const FRAME_MS = 31; // about 30 frames a second when standing still, and every frame while walking

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Draws into a layer that repeats sideways, so shapes crossing the edge join up. */
function wrapped(layer, draw) {
  for (const shift of [-layer.w, 0, layer.w]) {
    layer.ctx.save();
    layer.ctx.translate(shift, 0);
    draw(layer.ctx, random(layer.seed));
    layer.ctx.restore();
  }
  return layer;
}

export class Jungle {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.sprites = makeSprites();
    this.stop = 0; // how far along the trail we are, in screens
    this.move = null;
    this.awake = true; // false while hidden or scrolled out of view
    this.still = false; // true when the player wants less movement
    this.last = 0;
  }

  set({ awake = this.awake, still = this.still }) {
    this.awake = awake;
    this.still = still;
    this.wake();
  }

  /** Walks to a point on the trail: 0 is the entrance, 7 the deepest clearing. */
  walkTo(stop, { instant = false } = {}) {
    if (stop === this.stop && !this.move) return;
    if (instant || this.still) { this.stop = stop; this.move = null; this.draw(performance.now()); return; }
    this.move = { from: this.position(performance.now()), to: stop, start: performance.now(), ms: Math.min(2600, 1500 + Math.abs(stop - this.stop) * 250) };
    this.stop = stop;
  }

  position(now) {
    if (!this.move) return this.stop;
    const t = (now - this.move.start) / this.move.ms;
    if (t >= 1) { this.move = null; return this.stop; }
    return this.move.from + (this.move.to - this.move.from) * ease(Math.max(0, t));
  }

  wake() {
    if (this.running || !this.awake || !this.w) return;
    this.running = true;
    const tick = (now) => {
      if (!this.awake || this.still) { this.running = false; if (this.still) this.draw(now); return; }
      if (this.move || now - this.last >= FRAME_MS) { this.last = now; this.draw(now); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /** Fits the scene to a size in CSS pixels. */
  resize(cw, ch) {
    const scale = Math.max(2, Math.round(ch / 215));
    const w = Math.ceil(cw / scale);
    const h = Math.ceil(ch / scale);
    if (!cw || !ch || (w === this.w && h === this.h)) return;
    this.w = w;
    this.h = h;
    this.build();
    // Resizing clears a canvas, so do it last and the old picture stays up until the new one is ready.
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx.imageSmoothingEnabled = false;
    this.draw(performance.now());
    this.wake();
  }

  layer(width, parallax, seed) { return Object.assign(surface(width, this.h), { parallax, seed }); }

  build() {
    const { w, h } = this;
    const ground = Math.round(h * 0.7);
    this.ground = ground;
    const unit = Math.min(1, w / 260); // narrower shapes on phones

    this.sky = surface(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = Math.hypot((x - w * 0.5) / (w * 0.62 + 30), (y - h * 0.36) / (h * 0.6));
      const v = Math.max(0, Math.min(0.999, 1 - d)) * (SKY.length - 1);
      dot(this.sky.ctx, x, y, SKY[Math.floor(v) + (v % 1 > dither(x, y) ? 1 : 0)]);
    }

    this.far = wrapped(this.layer(w * 1.5, 0.12, 'far'), (ctx, rnd) => {
      const period = Math.round(w * 1.5);
      for (let x = 0; x < period; x += 9 + rnd() * 10) {
        const top = h * (0.36 + rnd() * 0.17);
        const r = 7 + rnd() * 9;
        ctx.fillStyle = HAZE[0];
        ctx.fillRect(Math.round(x), Math.round(top), 1 + Math.round(rnd()), h);
        foliage(ctx, rnd, x, top, r, r * 0.55, [HAZE[0], HAZE[1]], 0.8);
      }
      ctx.fillStyle = HAZE[0];
      ctx.fillRect(0, Math.round(h * 0.58), period, h);
    });

    // The feature layer is four screens long: the waterfall at the entrance, a ruin at the end.
    this.feature = this.layer(w * 4, 0.35, 'feature');
    wrapped(this.feature, (ctx, rnd) => {
      const period = w * 4;
      for (let x = 0; x < period; x += 12 + rnd() * 12) {
        const home = Math.abs(((x + period / 2) % period) - period / 2 - w * 0.5) < 34 * unit + 12;
        const top = home ? h * 0.5 : h * (0.3 + rnd() * 0.2);
        const r = (9 + rnd() * 10) * (0.6 + unit * 0.4);
        if (!home) trunk(ctx, rnd, x, Math.round(top), ground, 2 + Math.round(rnd() * 2), [FAR[0]], 0.3);
        foliage(ctx, rnd, x, top, r, r * 0.6, home ? [FAR[0], FAR[1]] : FAR, 0.9);
      }
      ctx.fillStyle = FAR[0];
      ctx.fillRect(0, Math.round(h * 0.6), period, h);
      this.cliff(ctx, rnd, Math.round(w * 0.5), ground, unit);
      this.ruin(ctx, rnd, Math.round(w * (0.5 + 7 * 0.35)), ground, unit);
    });

    this.mid = wrapped(this.layer(w * 1.7, 0.55, 'mid'), (ctx, rnd) => {
      const period = Math.round(w * 1.7);
      const gap = 30 * (0.5 + unit * 0.5);
      for (let x = 0; x < period; x += gap + rnd() * gap) {
        if (Math.abs(x - w * 0.5) < w * 0.19) continue; // keep a clear view of the waterfall
        const width = 3 + rnd() * 5 * unit;
        trunk(ctx, rnd, x, -2, ground + 5, width, [MID[0], MID[1]], 0.8);
        const crown = h * (0.04 + rnd() * 0.22);
        foliage(ctx, rnd, x, crown, 18 * unit + 8, 10 + rnd() * 6, MID);
        if (rnd() < 0.7) foliage(ctx, rnd, x + (rnd() - 0.5) * 20, ground - 2, 12 * unit + 4, 6, MID);
      }
    });

    this.nearMid = wrapped(this.layer(w * 1.4, 0.78, 'nearmid'), (ctx, rnd) => {
      const period = Math.round(w * 1.4);
      const clear = (x) => Math.abs(x - w * 0.5) < w * 0.27;
      for (const at of [0.13, 0.86, 1.02, 1.22]) {
        const x = at * w + (rnd() - 0.5) * 8;
        trunk(ctx, rnd, x, -2, ground + 18, 6 + rnd() * 7 * unit, NEAR_MID, 1);
        foliage(ctx, rnd, x, h * 0.05, 26 * unit + 8, 13, NEAR_MID);
        for (let i = 0; i < 3; i++) vine(ctx, rnd, Math.round(x + (rnd() - 0.5) * 44 * unit), Math.round(h * 0.06), 18 + rnd() * h * 0.24, NEAR_MID.slice(1));
      }
      for (let x = 0; x < period; x += 8) {
        const far = clear(x) ? 12 : 0;
        foliage(ctx, rnd, x, ground + 15 + far + rnd() * 5, 9, 6 + rnd() * 5, NEAR_MID, 0.8);
      }
      ctx.fillStyle = NEAR_MID[0];
      for (let x = 0; x < period; x++) {
        const dip = clear(x) ? 30 : 19;
        ctx.fillRect(x, ground + dip + Math.round(Math.sin(x * 0.13) * 1.5), 1, h);
      }
      for (let i = 0; i < period * 0.5; i++) dot(ctx, rnd() * period, ground + 22 + rnd() * (h - ground), NEAR_MID[rnd() < 0.3 ? 2 : 1]);
    });
    this.cutRiver(this.nearMid.ctx);

    // The closest leaves sway, so they are drawn in four poses.
    this.near = [0, 1, 2, 3].map((pose) => wrapped(this.layer(w * 2, 1.25, 'near'), (ctx, rnd) => this.nearLeaves(ctx, rnd, pose, unit)));

    this.mist = [0, 1].map((n) => {
      const s = surface(w * 1.5, 34);
      const rnd = random('mist' + n);
      const puffs = Array.from({ length: 9 }, () => [rnd() * s.w, 10 + rnd() * 14, 16 + rnd() * 34, 3 + rnd() * 6]);
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        let v = 0;
        for (const [px, py, rx, ry] of puffs) for (const o of [-s.w, 0, s.w]) v += Math.max(0, 1 - Math.hypot((x - px - o) / rx, (y - py) / ry));
        if (v * 0.8 > dither(x, y)) dot(s.ctx, x, y, '#dfe9d0');
      }
      return s;
    });

    const rnd = random('fireflies');
    this.fireflies = Array.from({ length: 34 }, () => ({ x: rnd(), y: 0.3 + rnd() * 0.6, a: rnd() * 6.3, s: 0.3 + rnd() * 0.7, r: 3 + rnd() * 9 }));
    this.fallTile = surface(Math.round(17 * unit + 7), 64);
    for (let x = 0; x < this.fallTile.w; x++) {
      const base = WATER[1 + (x % 5 === 0 ? 1 : 0)];
      for (let y = 0; y < 64; y++) dot(this.fallTile.ctx, x, y, base);
      for (let i = 0; i < 5; i++) {
        const y = Math.floor(rnd() * 64);
        const len = 5 + Math.floor(rnd() * 12);
        for (let j = 0; j < len; j++) dot(this.fallTile.ctx, x, (y + j) % 64, WATER[rnd() < 0.6 ? 3 : 2]);
      }
    }
  }

  cliff(ctx, rnd, cx, ground, unit) {
    const { h } = this;
    const top = Math.round(h * 0.33);
    const half = Math.round(30 * unit + 10);
    this.fall = { x: cx - Math.round((17 * unit + 7) / 2), top: top + 4, bottom: ground + 2 };
    for (let y = top; y < ground + 6; y++) {
      const wide = half + Math.round((y - top) * 0.18 + Math.sin(y * 0.7) * 2 + Math.sin(y * 0.23) * 3);
      ctx.fillStyle = '#5c8c7b';
      ctx.fillRect(cx - wide, y, wide * 2, 1);
      ctx.fillStyle = '#6f9f8a';
      if (y % 5 < 3) ctx.fillRect(cx - wide + 3 + (y % 7), y, Math.round(wide * 0.5), 1);
    }
    for (let i = 0; i < 46; i++) {
      ctx.fillStyle = rnd() < 0.5 ? '#4a7a6b' : '#84b198';
      ctx.fillRect(Math.round(cx + (rnd() - 0.5) * half * 2), Math.round(top + 5 + rnd() * (ground - top)), 2 + Math.floor(rnd() * 5), 1);
    }
    foliage(ctx, rnd, cx - half * 0.75, top, half * 0.55, 7, FAR);
    foliage(ctx, rnd, cx + half * 0.75, top, half * 0.55, 7, FAR);
    foliage(ctx, rnd, cx - half - 2, top + (ground - top) * 0.55, 9, 8, MID);
    foliage(ctx, rnd, cx + half + 3, top + (ground - top) * 0.62, 10, 8, MID);
    // Pool and river
    for (let y = ground - 1; y < h; y++) {
      const t = (y - ground) / (h - ground);
      const wide = half * 0.95 + t * half * 1.2 + Math.sin(y * 0.3) * 1.5;
      ctx.fillStyle = WATER[0];
      ctx.fillRect(Math.round(cx - wide + Math.sin(t * 3) * 6), y, Math.round(wide * 2), 1);
    }
    foliage(ctx, rnd, cx - half - 6, ground + 3, 11, 5, MID);
    foliage(ctx, rnd, cx + half + 7, ground + 3, 11, 5, MID);
  }

  /** Opens a gap in the nearer bank so the river runs towards the player at the entrance. */
  cutRiver(ctx) {
    const { w, h, ground } = this;
    ctx.globalCompositeOperation = 'destination-out';
    for (let y = ground; y < h; y++) {
      const t = (y - ground) / (h - ground);
      const half = (w < 160 ? 16 : 34) + t * (w < 160 ? 12 : 40) + Math.sin(y * 0.35) * 2;
      ctx.fillRect(Math.round(w * 0.5 - half + Math.sin(t * 3) * 6), y, Math.round(half * 2), 1);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  ruin(ctx, rnd, cx, ground, unit) {
    const s = 0.55 + unit * 0.45;
    const stone = ['#3f6d61', '#548674', '#7fae97'];
    for (let step = 0; step < 6; step++) {
      const wide = Math.round((50 - step * 7) * s);
      const y = Math.round(ground - step * 10 * s);
      const tall = Math.round(10 * s) + 1;
      ctx.fillStyle = stone[1]; ctx.fillRect(cx - wide, y - tall, wide * 2, tall);
      ctx.fillStyle = stone[2]; ctx.fillRect(cx - wide, y - tall, wide * 2, 1);
      ctx.fillStyle = stone[0];
      for (let x = -wide + 4; x < wide; x += 7) ctx.fillRect(cx + x + (step % 2) * 3, y - tall + 2, 1, tall - 2);
    }
    const top = Math.round(ground - 60 * s);
    ctx.fillStyle = stone[1]; ctx.fillRect(cx - Math.round(12 * s), top - Math.round(12 * s), Math.round(24 * s), Math.round(13 * s));
    ctx.fillStyle = stone[2]; ctx.fillRect(cx - Math.round(14 * s), top - Math.round(13 * s), Math.round(28 * s), 2);
    ctx.fillStyle = '#17352f'; ctx.fillRect(cx - Math.round(4 * s), top - Math.round(9 * s), Math.round(8 * s), Math.round(10 * s));
    ctx.fillStyle = stone[0]; ctx.fillRect(cx - Math.round(6 * s), top, Math.round(12 * s), ground - top);
    ctx.fillStyle = stone[2]; for (let y = top; y < ground; y += 3) ctx.fillRect(cx - Math.round(6 * s), y, Math.round(12 * s), 1);
    foliage(ctx, rnd, cx - 34 * s, ground - 18 * s, 14 * s, 7, FAR);
    foliage(ctx, rnd, cx + 26 * s, top + 8, 10 * s, 5, FAR);
    foliage(ctx, rnd, cx + 44 * s, ground - 4, 14 * s, 7, MID);
  }

  nearLeaves(ctx, rnd, pose, unit) {
    const { w, h } = this;
    const sway = [0, 0.03, 0.05, 0.03][pose];
    const drift = [0, 1, 2, 1][pose];
    const size = 0.55 + unit * 0.45;
    const big = Math.round((16 + 16 * unit) * size);
    for (const screen of [0, 1]) {
      const ox = screen * w;
      const flip = screen ? 0.8 : 1;
      const left = ox - big * 0.12;
      const right = ox + w + big * 0.1;
      trunk(ctx, rnd, left, -2, h + 4, big * flip, TRUNK_NEAR, 1);
      trunk(ctx, rnd, right, -2, h + 4, big * (1.7 - flip), TRUNK_NEAR, 1);

      // Ground cover, lower in the middle so the view stays open
      for (let x = 0; x < w; x += 5) {
        const side = Math.abs(x / w - 0.5) * 2;
        foliage(ctx, rnd, ox + x, h + 4 - side ** 2.2 * h * 0.09, 7, 5 + side * 6, LEAF_DARK, 0.7);
      }
      // Canopy overhead, thicker at the sides
      for (let x = -4; x < w + 4; x += 7) {
        const side = Math.abs(x / w - 0.5) * 2;
        foliage(ctx, rnd, ox + x, -4 + side ** 2 * h * 0.045, 9, 5 + side ** 1.6 * 11, LEAF_DARK, 0.8);
      }
      for (const [at, len] of [[0.05, 0.42], [0.11, 0.26], [0.17, 0.17], [0.84, 0.2], [0.91, 0.34], [0.96, 0.24]]) {
        vine(ctx, rnd, Math.round(ox + at * w), Math.round(h * 0.03), Math.round(len * h * (screen ? 0.8 : 1)), [LEAF_DARK[2], LEAF_MID[2]], drift);
      }
      // Big tropical leaves: [x, y, angle, length, width, bend, colours, split]
      const L = 58 * size;
      const plants = [
        [0, 0.97, -1.15, L * 1.15, L * 0.3, 0.9, LEAF_MID, 0], [0.02, 1, -0.7, L * 1.05, L * 0.34, 0.8, LEAF_BRIGHT, 1],
        [-0.01, 0.95, -1.5, L * 1.2, L * 0.28, 0.5, LEAF_MID, 2], [0.05, 1.02, -0.35, L * 0.9, L * 0.26, 0.5, LEAF_MID, 0],
        [1, 0.97, -1.95, L * 1.15, L * 0.3, -0.9, LEAF_MID, 0], [0.98, 1, -2.45, L * 1.05, L * 0.36, -0.8, LEAF_BRIGHT, 1],
        [1.01, 0.94, -1.6, L * 1.2, L * 0.28, -0.5, LEAF_MID, 2], [0.95, 1.02, -2.8, L * 0.9, L * 0.26, -0.5, LEAF_MID, 0],
        [-0.01, 0.02, 0.35, L * 1.25, L * 0.34, 0.8, LEAF_MID, 2], [0.02, -0.01, 0.75, L * 1.1, L * 0.36, 0.6, LEAF_BRIGHT, 1],
        [1.01, 0.02, 2.8, L * 1.25, L * 0.34, -0.8, LEAF_MID, 2], [0.98, -0.01, 2.4, L * 1.1, L * 0.36, -0.6, LEAF_BRIGHT, 1],
      ];
      plants.forEach(([x, y, a, len, wide, bend, colours, split], i) => {
        const shrink = screen && i % 3 === 0 ? 0.75 : 1;
        leaf(ctx, ox + x * w, y * h, a + (i % 2 ? sway : -sway), len * shrink, wide, bend, colours, split);
      });
      // Flowers and mushrooms down in the undergrowth
      for (let i = 0; i < 7; i++) {
        const side = rnd() < 0.5 ? rnd() * 0.2 : 0.8 + rnd() * 0.2;
        const fx = ox + side * w;
        const fy = h - 5 - rnd() * 13;
        const c = screen ? '#a9d8cb' : '#e5c99a';
        dot(ctx, fx, fy, '#f4ecd2'); dot(ctx, fx - 1, fy, c); dot(ctx, fx + 1, fy, c); dot(ctx, fx, fy - 1, c); dot(ctx, fx, fy + 1, c);
      }
    }
  }

  tile(layer, camera, dx = 0) {
    const x = -((((camera * layer.parallax * this.w + dx) % layer.w) + layer.w) % layer.w);
    this.ctx.drawImage(layer.canvas, Math.round(x), 0);
    if (x + layer.w < this.w) this.ctx.drawImage(layer.canvas, Math.round(x + layer.w), 0);
    return Math.round(x);
  }

  draw(now) {
    if (!this.near) return;
    const { ctx, w, h, ground } = this;
    const camera = this.position(now);
    const depth = Math.min(1, camera / 7);
    const t = this.still ? 0 : now / 1000;

    ctx.globalAlpha = 1;
    ctx.drawImage(this.sky.canvas, 0, 0);
    this.tile(this.far, camera);
    this.drawMist(0, h * 0.42, t * 1.6, 0.5);
    this.tile(this.feature, camera);
    this.water(camera, t);
    this.rays(t, 1 - depth * 0.75);
    this.drawMist(1, ground - 26, -t * 2.4, 0.55);
    this.tile(this.mid, camera);
    this.birds(t, camera);
    this.drawMist(0, ground - 8, t * 3.2, 0.32);
    this.tile(this.nearMid, camera);
    this.butterfly(t);

    // Deeper in, the light fades to a cool green dusk
    if (depth > 0) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = depth * 0.72;
      ctx.fillStyle = '#3c6f72';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    const pose = Math.floor(t * 1.1) % 4;
    const nearX = this.tile(this.near[pose], camera);
    this.animals(nearX, t);
    this.lights(t, depth);
  }

  drawMist(n, y, dx, alpha) {
    const s = this.mist[n];
    const x = -(((dx % s.w) + s.w) % s.w);
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(s.canvas, Math.round(x), Math.round(y));
    this.ctx.drawImage(s.canvas, Math.round(x + s.w), Math.round(y));
    this.ctx.globalAlpha = 1;
  }

  water(camera, t) {
    const { ctx, fall, fallTile, h, w, ground } = this;
    const period = this.feature.w;
    let x = fall.x - camera * this.feature.parallax * w;
    if (x < -w) x += period;
    if (x > w || x < -w) return;
    const tall = fall.bottom - fall.top;
    const offset = Math.floor(t * 26) % 64;
    ctx.save();
    ctx.beginPath();
    ctx.rect(Math.round(x), fall.top, fallTile.w, tall);
    ctx.clip();
    for (let y = offset - 64; y < tall; y += 64) ctx.drawImage(fallTile.canvas, Math.round(x), fall.top + y);
    ctx.restore();
    const cx = x + fallTile.w / 2;
    const rnd = random('spray' + Math.floor(t * 8));
    for (let i = 0; i < 26; i++) dot(ctx, cx + (rnd() - 0.5) * fallTile.w * 1.7, ground - rnd() * 6 + 2, WATER[2 + (rnd() > 0.4)]);
    for (let y = ground + 3; y < h; y += 3) {
      const near = (y - ground) / (h - ground);
      for (let i = 0; i < 4; i++) {
        const phase = Math.sin(t * 0.9 + y * 1.7 + i * 2.1);
        if (phase < -0.1) continue;
        ctx.fillStyle = WATER[phase > 0.75 ? 3 : 1 + (i % 2)];
        ctx.fillRect(Math.round(cx + Math.sin(y * 12.9 + i * 4.1) * (18 + near * 38) * Math.min(1, w / 220) + phase * 2), y, 2 + Math.round(near * 6 + i), 1);
      }
    }
  }

  rays(t, strength) {
    const { ctx, w, h } = this;
    ctx.fillStyle = '#fbf4d6';
    [[0.32, 0.07, -0.16], [0.47, 0.1, -0.05], [0.63, 0.06, 0.09], [0.74, 0.09, 0.2]].forEach(([x, wide, lean], i) => {
      ctx.globalAlpha = (0.1 + Math.sin(t * 0.35 + i * 1.9) * 0.045) * strength;
      for (let y = 0; y < h * 0.78; y++) {
        const p = y / h;
        ctx.fillRect(Math.round((x + lean * p) * w), y, Math.round(wide * w * (0.7 + p)), 1);
      }
    });
    ctx.globalAlpha = 1;
  }

  birds(t, camera) {
    const { w, h } = this;
    for (let i = 0; i < 3; i++) {
      const x = ((t * 5 + i * 9 - camera * 30) % (w * 1.8)) - w * 0.3;
      const y = h * 0.3 + i * 4 + Math.sin(t * 0.6 + i) * 3;
      const up = Math.floor(t * 4 + i) % 2;
      for (const [dx, dy] of up ? [[-2, -1], [-1, 0], [0, 0], [1, 0], [2, -1]] : [[-2, 1], [-1, 0], [0, 0], [1, 0], [2, 1]]) dot(this.ctx, x + dx, y + dy, '#3f7364');
    }
  }

  butterfly(t) {
    const x = this.w * (0.5 + Math.sin(t * 0.17) * 0.36);
    const y = this.h * (0.62 + Math.sin(t * 0.41) * 0.07) + Math.sin(t * 3) * 1.5;
    this.ctx.drawImage(this.sprites.butterfly[Math.floor(t * 6) % 2], Math.round(x), Math.round(y));
  }

  animals(nearX, t) {
    const { ctx, w, h, sprites } = this;
    if (w < 150) return;
    const blink = t % 5 < 0.18 ? 1 : 0;
    const screen = this.near[0].w / 2;
    for (const wrap of [0, this.near[0].w]) {
      const branch = (x, y, len) => {
        ctx.fillStyle = TRUNK_NEAR[1]; ctx.fillRect(Math.round(x), y, len, 3);
        ctx.fillStyle = TRUNK_NEAR[2]; ctx.fillRect(Math.round(x), y, len, 1);
      };
      const tx = nearX + wrap + 12;
      branch(tx - 6, Math.round(h * 0.5) + 12, 34);
      ctx.drawImage(sprites.toucan[blink], tx + 8, Math.round(h * 0.5));
      const sx = nearX + wrap + screen * 2 - 46;
      branch(sx - 4, Math.round(h * 0.36), 48);
      ctx.drawImage(sprites.sloth, sx, Math.round(h * 0.36) + 1 + (Math.sin(t * 0.7) > 0.6 ? 1 : 0));
    }
  }

  lights(t, depth) {
    const { ctx, w, h } = this;
    const count = Math.round(9 + depth * 25);
    for (let i = 0; i < count; i++) {
      const f = this.fireflies[i];
      const glow = Math.sin(t * f.s * 1.6 + f.a);
      if (glow < -0.2) continue;
      const x = f.x * w + Math.sin(t * f.s * 0.5 + f.a) * f.r;
      const y = f.y * h + Math.cos(t * f.s * 0.4 + f.a * 2) * f.r * 0.7;
      if (glow > 0.35) {
        ctx.globalAlpha = 0.28;
        disc(ctx, x, y, 2, '#f0e29a');
        ctx.globalAlpha = 1;
      }
      dot(ctx, x, y, glow > 0.35 ? '#fff6cf' : '#c9cf8e');
    }
  }
}
