import { api } from '../api.js';
import { el, number, plural } from './dom.js';

/** Real scores only. With no server, or no players yet, it says so. */
export function leaderboard(day, { limit = 10, empty = 'Nobody is on this leaderboard yet.', onload } = {}) {
  const box = el('div.board', { 'aria-busy': 'true' }, el('p.quiet', {}, 'Loading scores…'));
  box.refresh = async () => {
    const data = await api.leaderboard(day);
    box.removeAttribute('aria-busy');
    if (data.offline || data.error) {
      box.replaceChildren(el('p.quiet', {}, 'The global leaderboard isn’t connected right now. Your scores are still saved on this device.'));
      return;
    }
    onload?.();
    if (!data.players) { box.replaceChildren(el('p.quiet', {}, empty)); return; }
    const row = (r) => el(`li${r.you ? '.you' : ''}`, {}, el('span.rank', {}, r.rank), el('span.who', {}, r.name, r.you ? el('small', {}, 'you') : null), el('b', {}, number(r.score)));
    const top = data.top.slice(0, limit);
    box.replaceChildren(
      el('ol.board-list', {}, top.map(row), data.you && !top.some((r) => r.you) ? row({ ...data.you, you: true }) : null),
      el('p.quiet', {}, data.you ? `Your position: ${number(data.you.rank)} of ${number(data.players)}.` : `${plural(data.players, 'player')} so far.`));
  };
  box.refresh();
  return box;
}
