// Party screens: finding a party, the lobby, playing together, and the results.
import { RULES } from '../config.js';
import { Party, createParty, joinParty } from '../party.js';
import { api } from '../api.js';
import { store } from '../store.js';
import { game as sound } from '../audio/effects.js';
import { announce, el, icon, number, plural } from './dom.js';
import { answerPanel, keepTyping } from './answer-panel.js';
import { avatar, avatarPicker } from './avatars.js';
import { roundReview } from './review.js';
import { burst, openDialog, topBar, trail } from './shell.js';

let notice = ''; // why the player is back at the party menu, such as being removed

export const party = (context) => (context.args[0] ? room(context) : menu(context));

const sheet = (...content) => el('div.page', {}, topBar(), el('main.sheet', { id: 'main', tabindex: -1 }, content));
const button = (text, kind, onclick, soundName = 'click') => el(`button.${kind}`, { type: 'button', 'data-sound': soundName, onclick }, text);

// ---------- Finding a party ----------

function menu({ go }) {
  const message = el('p.party-message', { role: 'status' }, notice);
  notice = '';
  const enter = async (asking) => {
    const res = await asking;
    if (res.code) go('party/' + res.code); else message.textContent = res.offline ? 'Parties need the game’s server, and it can’t be reached right now.' : res.error;
  };
  const code = el('input', { id: 'party-code', maxlength: 5, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'ABCDE' });
  const list = el('ul.lobbies');
  let shown = '';
  async function refresh() {
    if (document.hidden) return;
    const res = await api.parties();
    const text = JSON.stringify(res);
    if (text === shown) return;
    shown = text;
    if (!res.parties) { list.replaceChildren(el('li.quiet', {}, 'Open parties can’t be loaded right now.')); return; }
    list.replaceChildren(...(res.parties.length ? res.parties.map((p) => {
      const full = p.players >= res.max;
      return el('li', {},
        el('div.lobby-who', {}, el('b', {}, `${p.host}’s party`), el('span.faces', {}, p.avatars.map((a) => avatar(a)))),
        el('span.lobby-count', {}, el('b.num', {}, `${p.players}/${res.max}`), el('small', {}, full ? 'Full' : p.playing ? 'Playing now' : 'Waiting to start')),
        full ? null : el('button.secondary', { type: 'button', 'aria-label': `Join ${p.host}’s party`, onclick: () => enter(joinParty(p.code)) }, 'Join'));
    }) : [el('li.quiet', {}, 'No open parties right now. Create one and it’ll show up here for others.')]));
  }
  refresh();
  const timer = setInterval(refresh, 3000);
  return { stop: 2, leave: () => clearInterval(timer), view: sheet(
    el('header.stack', {}, el('h1', {}, 'Party'), el('p', {}, `Up to 8 players, the same ${RULES.rounds} categories, all at once. It won’t change your daily score, streak or rank.`), message),
    el('div.party-ways', {},
      button('Create a party', 'primary', () => enter(createParty()), 'start'),
      el('form', { onsubmit: (e) => { e.preventDefault(); if (code.value.trim()) enter(joinParty(code.value.trim())); } },
        el('label', { for: 'party-code' }, 'Or join with a code'), el('div.field-row', {}, code, el('button.secondary', { type: 'submit' }, 'Join')))),
    el('section', {}, el('h2', {}, 'Open parties'), list),
    el('section', {}, el('h2', {}, 'Your character'), avatarPicker(() => {}).box)) };
}

// ---------- Inside a party ----------

function room({ go, jungle, args }) {
  const view = el('div', {}, sheet(el('p', {}, 'Joining the party…')));
  let current; // the Party
  let screen; // what's drawn: { name, update, stop }
  let left = false;

  const out = (reason = '') => { notice = reason; go('party', { replace: true }); };
  joinParty(args[0]).then((res) => {
    if (left) { if (res.code) api.party('leave', { code: res.code }); return; }
    if (!res.code) { out(res.offline ? 'Parties need the game’s server, and it can’t be reached right now.' : res.error); return; }
    current = new Party(res, update, out);
    update();
  });

  function update() {
    const name = current.playing ? 'game' : 'lobby';
    if (screen?.name !== name) {
      screen?.stop?.();
      screen = (name === 'game' ? playing : lobby)(current, { jungle, leave: () => { current.leave(); out(); } });
      view.replaceChildren(screen.view);
      document.body.dataset.view = name === 'game' ? 'play' : 'party';
      window.scrollTo(0, 0);
      screen.ready?.();
    }
    screen.update();
  }

  return { view, stop: 2, leave: () => {
    left = true;
    screen?.stop?.();
    // Looking at another page keeps your place for a minute or so. The Leave button gives it up.
    if (current && !current.stopped) current.stop();
  } };
}

const ranked = (members) => {
  const sorted = members.filter((m) => !m.waiting).sort((a, b) => b.score - a.score || a.id - b.id);
  return sorted.map((m) => ({ ...m, place: sorted.findIndex((x) => x.score === m.score) + 1 }));
};
const standings = (party, extra) => el('ol.standings', {}, ranked(party.view.members).map((m) =>
  el(`li${m.id === party.view.you ? '.you' : ''}${m.away ? '.away' : ''}`, {}, el('span.place.num', {}, m.place), avatar(m.avatar),
    el('span.who', {}, m.name, m.id === party.view.you ? el('small', {}, 'you') : null, m.away ? el('small', {}, 'away') : null), extra ? el('small', {}, extra(m)) : null, el('b.num', {}, number(m.score)))));

// ---------- The lobby, which is also where results are shown ----------

function lobby(party, { leave }) {
  const link = `${location.origin}${location.pathname}#/party/${party.view.code}`;
  const message = el('p.party-message', { role: 'status' });
  const send = async (path, data) => { message.textContent = await party.send(path, data) ?? ''; return !message.textContent; };
  const copy = button('Copy invite link', 'secondary', async () => {
    try { await navigator.clipboard.writeText(link); copy.textContent = 'Link copied'; } catch { message.textContent = link; }
    setTimeout(() => { copy.textContent = 'Copy invite link'; }, 2000);
  });
  const results = el('section.stack', { hidden: true });
  const people = el('ul.party-people');
  const count = el('h2');
  const start = button('Start', 'primary.big', () => send('start'), 'start');
  const waitingFor = el('p.quiet', { role: 'status' });
  const name = el('input', { id: 'party-name', maxlength: 16, autocomplete: 'off', value: party.me.name });
  const saved = el('p.quiet', { role: 'status' });
  const open = el('input', { type: 'checkbox', role: 'switch', onchange: () => send('open', { open: open.checked }) });
  const openRow = el('label.switch', {}, el('span', {}, 'Show in open parties', el('small', {}, 'Anyone can join. Turn it off to invite people with the code only.')), open);
  const face = el('div.my-face');
  const picker = avatarPicker((value) => { party.send('me', { avatar: value }); });
  const drawFace = () => face.replaceChildren(avatar(party.me.avatar));

  const kick = (m) => {
    const dialog = openDialog(`Remove ${m.name}?`, el('div.stack', {}, el('p', {}, 'They’ll leave straight away and can’t come back to this party.'),
      el('div.button-row', {}, button('Remove', 'primary', () => { dialog.close(); send('kick', { member: m.id }); }), button('Cancel', 'secondary', () => dialog.close(), 'back'))));
  };
  const person = (m) => el(`li${m.id === party.view.you ? '.you' : ''}${m.away ? '.away' : ''}`, {}, avatar(m.avatar),
    el('span.who', {}, m.name, el('small', {}, [m.id === party.view.you ? 'you' : null, m.id === party.view.host ? 'host' : null, m.away ? 'away' : null, m.wins ? plural(m.wins, 'win') : null].filter(Boolean).join(', '))),
    party.isHost && m.id !== party.view.you ? el('button.secondary', { type: 'button', 'aria-label': `Remove ${m.name}`, onclick: () => kick(m) }, 'Kick') : null);

  let drawn = '';
  let before = party.view.members.length;
  let celebrated = '';
  function celebrate() {
    const game = party.view.code + party.view.game;
    const list = ranked(party.view.members);
    const winners = list.filter((m) => m.place === 1);
    const tied = winners.map((m) => m.name).join(' and ');
    results.replaceChildren(el('h2.winner', {}, winners[0]?.score ? (winners.length > 1 ? `${tied} tied!` : `${tied} wins!`) : 'Nobody scored this time'), standings(party));
    if (celebrated === game) return;
    celebrated = game;
    const won = list.length > 1 && winners[0].score > 0 && winners.some((m) => m.id === party.view.you);
    if (won && store.get().lastPartyWin !== game) { store.update((s) => { s.partyWins++; s.lastPartyWin = game; }); picker.draw(); }
    sound.complete();
    announce(results.querySelector('.winner').textContent);
    if (won) requestAnimationFrame(() => burst(results.querySelector('.winner'), { count: 20, reach: 140 }));
  }

  return {
    name: 'lobby',
    view: sheet(
      el('header.party-head', {}, el('div', {}, el('h1', {}, 'Party'), el('p.quiet', {}, 'Join code')), el('p.party-code.pixel', { 'aria-label': [...party.view.code].join(' ') }, party.view.code),
        el('div.button-row', {}, copy, button('Leave', 'secondary', leave, 'back'))),
      results,
      el('section', {}, count, people, message, start, waitingFor, openRow),
      el('section', {}, el('h2', {}, 'You'),
        el('div.party-me', {}, face, el('form.name-form', { onsubmit: async (e) => {
          e.preventDefault();
          const wanted = name.value.trim();
          const problem = await party.send('me', { name: wanted });
          saved.textContent = problem ?? 'Name saved.';
          if (!problem) { name.value = party.me.name; store.update((s) => { s.partyName = party.me.name; }); }
        } }, el('label', { for: 'party-name' }, 'Your party name'), el('div.field-row', {}, name, el('button.secondary', { type: 'submit' }, 'Save')), saved)),
        picker.box)),
    update() {
      const { members, state, host, index, max } = party.view;
      const text = JSON.stringify([party.view, party.offline], (key, value) => (key === 'elapsed' ? undefined : value));
      if (text === drawn) return;
      drawn = text;
      if (members.length > before) sound.round();
      before = members.length;
      drawFace();
      count.textContent = `Players ${members.length}/${max}`;
      people.replaceChildren(...members.map(person));
      open.checked = party.view.open;
      openRow.hidden = !party.isHost;
      results.hidden = state === 'lobby';
      if (state === 'done') celebrate();
      if (state === 'playing') results.replaceChildren(el('h2', {}, `Round ${index + 1} of ${RULES.rounds} is on`), standings(party));
      const ready = members.filter((m) => !m.away).length > 1;
      start.hidden = !party.isHost || state === 'playing';
      start.disabled = !ready;
      start.textContent = state === 'done' ? 'Play again' : 'Start';
      const hostName = members.find((m) => m.id === host).name;
      waitingFor.textContent = party.offline ? 'Connection lost. Trying again…' : state === 'playing' ? 'You’ll play in the next game.'
        : !ready ? 'You need at least one more player. Share the code or the invite link.' : party.isHost ? '' : `Waiting for ${hostName} to start.`;
    },
  };
}

// ---------- Playing ----------

function playing(party, { jungle, leave }) {
  let phase = '';
  let round = ''; // the game and round on screen
  let reviewed = null;
  let strip = '';
  let pressed;
  const progress = el('div.progress');
  const score = el('b.num');
  const others = el('ol.party-strip', { 'aria-label': 'Scores so far' });
  const review = el('section.panel.review', { hidden: true });
  const table = el('section');
  const clock = el('p.next-in', { role: 'timer' });
  const next = button('', 'primary', () => {
    // The server takes everyone's last words for a moment after the buzzer, so an early press waits for that.
    const { index, reviewMs } = party.view;
    next.disabled = true;
    pressed = setTimeout(async () => { await party.send('next', { index }); next.disabled = false; }, Math.max(0, 2800 - (reviewMs - party.position().left)));
  }, 'next');

  const total = () => party.me.score - party.me.round + party.round.score; // ahead of the server's news
  const panel = answerPanel((text) => {
    if (phase !== 'play' || party.position().phase !== 'play') return null;
    const result = party.submit(text);
    score.textContent = number(total());
    return result;
  }, () => party.round.score);
  const view = el('div.game', {}, el('header.top-bar', {}, el('span.brand', {}, 'Party ' + party.view.code), el('div.top-tools', {}, button('Leave', 'secondary', () => {
    const dialog = openDialog('Leave the game?', el('div.stack', {}, el('p', {}, 'You’ll lose your score in this party.'),
      el('div.button-row', {}, button('Leave', 'primary', () => { dialog.close(); leave(); }, 'back'), button('Keep playing', 'secondary', () => dialog.close()))));
  }, 'back'))),
  el('main.play', { id: 'main' }, el('div.play-head', {}, progress, el('p.total', {}, el('span', {}, 'Score '), score)), others, panel.stage, review));

  function setPhase(at) {
    const was = phase;
    phase = at.phase;
    view.classList.toggle('is-intro', phase === 'intro');
    view.classList.toggle('is-review', phase === 'over');
    if (phase === 'over') { endRound(was); return; }
    if (phase === 'intro') { sound.round(); panel.intro(at.left); } else panel.start(at.left);
    panel.focus();
  }

  function endRound(was) {
    if (was === 'play') { party.settle(panel.input.value); sound.timeUp(); }
    panel.input.blur();
    reviewed = party.record();
    const heading = el('h1.prompt', { tabindex: -1 }, reviewed.prompt);
    next.disabled = false;
    next.textContent = party.isLast ? 'See the results' : 'Next category';
    review.replaceChildren(
      el('header.review-head', {}, el('div', {}, el('p.quiet', {}, was === 'play' ? 'Time’s up' : 'Round over'), heading),
        el('p.round-total', {}, el('b.num', {}, number(reviewed.score)), el('span', {}, 'points this round'))),
      table, roundReview(reviewed), el('div.review-actions', {}, clock, next));
    review.hidden = false;
    window.scrollTo(0, 0);
    heading.focus({ preventScroll: true });
    announce(`Time’s up. ${number(reviewed.score)} points from ${plural(reviewed.found.length, 'answer')}.`);
    if (reviewed.found.some((a) => a.gem) && was === 'play') burst(review.querySelector('.gem-note'), { count: 16 });
  }

  function tick() {
    const at = party.position();
    if (at.phase !== phase) setPhase(at);
    if (at.phase === 'play') panel.tick(at.left);
    if (at.phase === 'over') clock.textContent = party.offline ? 'Connection lost. Trying again…' : at.left ? `${party.isLast ? 'Results' : 'Next category'} in ${Math.ceil(at.left / 1000)}` : 'Starting…';
  }

  const timer = setInterval(tick, 100);
  const stopTyping = keepTyping(view, panel.input, () => phase !== 'over');
  return {
    name: 'game', view,
    stop: () => { clearInterval(timer); clearTimeout(pressed); stopTyping(); },
    update() {
      const { game, index, members } = party.view;
      if (round !== `${game}.${index}`) {
        round = `${game}.${index}`;
        phase = '';
        review.hidden = true;
        review.replaceChildren();
        window.scrollTo(0, 0);
        jungle.walkTo(Math.min(7, index + 1));
        progress.replaceChildren(trail(index, index, RULES.rounds), el('span', {}, `Round ${index + 1} of ${RULES.rounds}`));
        panel.show(party.question, party.round.found.map((n) => party.question.answers[n]), party.isLast ? 'Final round' : `Round ${index + 1}`);
      }
      score.textContent = number(total());
      next.hidden = !party.isHost;
      const text = JSON.stringify(members);
      if (text !== strip) {
        strip = text;
        others.replaceChildren(...ranked(members).map((m) => el(`li${m.id === party.view.you ? '.you' : ''}${m.away ? '.away' : ''}`, {}, avatar(m.avatar), el('span', {}, m.name), el('b.num', {}, number(m.score)))));
        table.replaceChildren(el('h3', {}, 'Standings'), standings(party, (m) => `+${number(m.round)}`));
      }
      tick();
    },
  };
}
