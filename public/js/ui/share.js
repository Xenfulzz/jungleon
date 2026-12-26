// Draws the picture players can share. It names the categories but gives no answers away.
import { GAME } from '../config.js';
import { drawLogo } from './logo.js';
import { el, number, plural } from './dom.js';
import { openDialog } from './shell.js';

const W = 1080;
const H = 1350;

function fitText(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text;
  let cut = text;
  while (ctx.measureText(cut + '…').width > width) cut = cut.slice(0, -1);
  return cut.trimEnd() + '…';
}

export async function drawCard(result, { title, extra }, jungle) {
  await Promise.all(['500 30px Figtree', '800 30px Figtree'].map((f) => document.fonts.load(f)));
  const canvas = el('canvas', { width: W, height: H });
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const scene = await jungle.snapshot();
  const zoom = Math.max(W / scene.width, H / scene.height);
  ctx.drawImage(scene, (W - scene.width * zoom) / 2, (H - scene.height * zoom) / 2, scene.width * zoom, scene.height * zoom);
  ctx.fillStyle = 'rgba(9, 28, 25, .45)';
  ctx.fillRect(0, 0, W, H);

  const logo = drawLogo();
  const size = Math.floor(860 / logo.width);
  ctx.drawImage(logo, Math.round((W - logo.width * size) / 2), 44, logo.width * size, logo.height * size);
  const top = 44 + logo.height * size + 14;

  // Panel with stepped pixel corners
  ctx.fillStyle = 'rgba(10, 30, 27, .94)';
  ctx.fillRect(76, top, W - 152, H - top - 64);
  ctx.fillRect(64, top + 12, W - 128, H - top - 88);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#b9d8b4';
  ctx.font = '500 32px Figtree, sans-serif';
  ctx.fillText(title, W / 2, top + 66);
  const total = drawLogo(number(result.score));
  ctx.drawImage(total, Math.round((W - total.width * 4) / 2), top + 74, total.width * 4, total.height * 4);
  ctx.fillStyle = '#b9d8b4';
  ctx.font = '500 32px Figtree, sans-serif';
  ctx.fillText(`${plural(result.correct, 'answer')} · ${result.accuracy}% accuracy${extra ? ` · ${extra}` : ''}`, W / 2, top + 270);

  const most = Math.max(1, ...result.rounds.map((r) => r.score));
  const left = 116;
  const right = W - 116;
  const first = top + 335;
  const step = (H - 100 - first) / 7;
  result.rounds.forEach((r, i) => {
    const y = first + i * step;
    ctx.textAlign = 'right';
    ctx.font = '800 34px Figtree, sans-serif';
    ctx.fillStyle = '#f6f0d8';
    const points = number(r.score);
    ctx.fillText(points, right, y + 26);
    const gem = r.found.some((a) => a.gem);
    const space = right - left - ctx.measureText(points).width - (gem ? 70 : 30);
    ctx.textAlign = 'left';
    ctx.font = '500 31px Figtree, sans-serif';
    const label = fitText(ctx, r.prompt, space);
    ctx.fillText(label, left, y + 24);
    if (gem) {
      const x = left + ctx.measureText(label).width + 16;
      ctx.fillStyle = '#8fe3d6';
      ['.######.', '#.####.#', '########', '.######.', '..####..', '...##...'].forEach((row, dy) => [...row].forEach((c, dx) => { if (c === '#') ctx.fillRect(x + dx * 4, y + 2 + dy * 4, 4, 4); }));
    }
    const cells = 40;
    const lit = Math.round((r.score / most) * cells);
    for (let c = 0; c < cells; c++) {
      ctx.fillStyle = c < lit ? '#7bb083' : '#1d443b';
      ctx.fillRect(left + c * ((right - left + 6) / cells), y + 42, (right - left + 6) / cells - 6, 12);
    }
  });
  return canvas;
}

export function shareText(result, { title, extra }) {
  const most = Math.max(1, ...result.rounds.map((r) => r.score));
  const blocks = result.rounds.map((r) => (r.found.some((a) => a.gem) ? '💎' : r.score === 0 ? '⬛' : r.score / most > 0.6 ? '🌳' : r.score / most > 0.25 ? '🌿' : '🌱')).join('');
  const link = /^(localhost|127\.)/.test(location.hostname) ? '' : '\n' + location.origin;
  return `${GAME.name} ${title}: ${number(result.score)} points\n${blocks}\n${plural(result.correct, 'answer')}${extra ? `, ${extra}` : ''}${link}`;
}

export async function openShare(result, about, jungle) {
  const canvas = await drawCard(result, about, jungle);
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
  const text = shareText(result, about);
  const file = new File([blob], `${GAME.name.toLowerCase()}-${result.day ?? 'unlimited'}.png`, { type: 'image/png' });
  const url = URL.createObjectURL(blob);
  const status = el('p.quiet', { role: 'status' });
  const copy = async (what, action) => { try { await action(); status.textContent = `${what} copied.`; } catch { status.textContent = `Your browser didn’t allow copying. You can save the image instead.`; } };
  const canShare = navigator.canShare?.({ files: [file] });
  openDialog('Share your result', el('div.stack', {},
    el('img.share-preview', { src: url, alt: `Result card: ${number(result.score)} points, ${about.title}`, width: W, height: H }),
    el('div.button-row', {},
      canShare ? el('button.primary', { type: 'button', onclick: () => navigator.share({ files: [file], text }).catch(() => {}) }, 'Share') : null,
      el(`a.${canShare ? 'secondary' : 'primary'}`, { href: url, download: file.name }, 'Save image'),
      window.ClipboardItem ? el('button.secondary', { type: 'button', onclick: () => copy('Image', () => navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])) }, 'Copy image') : null,
      el('button.secondary', { type: 'button', onclick: () => copy('Text', () => navigator.clipboard.writeText(text)) }, 'Copy text')), status),
  { onclose: () => URL.revokeObjectURL(url) });
}
