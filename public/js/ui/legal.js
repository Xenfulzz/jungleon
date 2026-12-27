// Privacy, terms and safety. These describe what the game really does: if that changes, change these too.
import { canSignIn } from '../account.js';
import { OWNER } from '../config.js';
import { el } from './dom.js';
import { topBar } from './shell.js';

const UPDATED = '27 December 2026';
const p = (...text) => el('p', {}, ...text);
const list = (...items) => el('ul', {}, items.map((x) => el('li', {}, x)));
const contact = () => (OWNER.email ? el('a', { href: 'mailto:' + OWNER.email }, OWNER.email) : 'the contact address, which hasn’t been added yet');
const owner = () => OWNER.name || 'the owner of Jungleon';

export const legalLinks = () => el('nav.legal-links', { 'aria-label': 'Legal' },
  el('a', { href: '#/privacy' }, 'Privacy'), el('a', { href: '#/terms' }, 'Terms'), el('a', { href: '#/safety' }, 'Safety'));

const page = (title, topics) => () => ({ stop: 0, view: el('div.page', {}, topBar(),
  el('main.sheet.faq', { id: 'main', tabindex: -1 }, el('h1', {}, title), el('p.quiet', {}, 'Last updated ' + UPDATED),
    topics().filter(Boolean).map(([heading, body]) => el('section', {}, el('h2', {}, heading), body)), legalLinks())) });

export const privacy = page('Privacy', () => [
  ['The short version', [p('You can play without an account. There are no adverts, no tracking cookies, and your information is never sold.')]],
  ['Who is responsible', [p('Jungleon is run by ', owner(), '. For anything about your information, write to ', contact(), '.')]],
  ['What is kept in your browser', [p('Your settings, results, streak, rank, statistics and GEMs, plus a random player code so the leaderboard knows it’s you. The game needs these to work. Clearing this site’s data in your browser removes them.')]],
  ['What is kept on the server', [list(
    'When you play a Daily Challenge: your random player code, the times you started and finished, the answers you typed, your score, and your leaderboard name if you choose one. Your name and score are public.',
    'When you join a party: your party name, character, answers and score, shown to the others in it. If the party is open, anyone can see it’s there. This is only held in memory and disappears when the party ends.',
    'While the game is open: a scrambled copy of your player code, to count how many people are online. It’s only held in memory and is dropped soon after you leave.',
    'When you report a missing answer: the answer and its category, without your name or player code.',
    'Your internet address is held in memory for up to a minute to stop floods of requests. The game doesn’t save it.')]],
  canSignIn() ? ['If you sign in with Google', [
    p('Signing in is optional. Google sends us your name, email address and picture along with an ID number. We keep only the ID number, to recognise you next time, and save your game progress with it so it follows you between devices.'),
    p('Google’s button is loaded when you open Settings while signed out, and Google may then use its own cookies. ', el('a', { href: 'https://policies.google.com/privacy', target: '_blank', rel: 'noopener' }, 'Google’s privacy policy'), ' covers that part.')]] : null,
  ['Why we are allowed to use it', [p('To run the game you asked to play, and because we have a fair interest in stopping cheating and keeping names decent.')]],
  ['Who else sees it', [p('The company that hosts the game stores it for us and may keep its own short-term security logs, including internet addresses. We may share information if the law requires it.')]],
  ['How long it is kept', [p('Scores and accounts are kept until you ask us to delete them or the game closes. Reports of missing answers aren’t linked to you and may be kept.')]],
  ['Your choices and rights', [
    p('You can ask to see, correct or delete your information, or object to how it’s used. ', canSignIn() ? 'If you’re signed in, “Delete account” in Settings removes your account, progress and scores straight away. ' : '', 'Otherwise write to ', contact(), '. Depending on where you live, you can also complain to your data protection authority.')]],
  ['Children', [p('Jungleon can be played without giving any personal details. Please don’t use your real name on the leaderboard. If you’re under 13, or under the age for online accounts where you live, ask a parent or guardian before signing in or choosing a name. Parents can ask us to delete a child’s information.')]],
  ['Changes', [p('If this page changes, the date at the top changes too.')]],
]);

export const terms = page('Terms', () => [
  ['Using the game', [p('Jungleon is run by ', owner(), '. By playing, you agree to these terms. If you don’t agree, please don’t use the game.')]],
  ['Playing fairly', [p('Please don’t:'), list('cheat, or use software to play or send scores for you', 'try to break, overload or get into parts of the game that aren’t meant for you', 'use a leaderboard name that breaks the safety rules', 'pretend to be someone else')]],
  ['Names and scores', [p('We can remove a name or score that breaks these terms or the ', el('a', { href: '#/safety' }, 'safety rules'), ', and stop someone using the leaderboard. If you think we got it wrong, write to ', contact(), '.')]],
  ['Answers and mistakes', [p('The categories and accepted answers are put together with care, but they won’t always be complete or right. They’re for fun, so don’t rely on them for anything important.')]],
  ['The game may change', [p('The game is free. It may change, stop working for a while or close, and progress can be lost. We’ll try to avoid that.')]],
  ['Responsibility', [p('The game is provided as it is. As far as the law allows, we aren’t responsible for losses that come from using it. Nothing here limits rights you have by law, or responsibility that can’t legally be limited.')]],
  ['What belongs to whom', [p('The game’s design, artwork, code and question lists belong to ', owner(), ' or are used with permission. Brand, film and other names in the answers belong to their owners, who aren’t connected with Jungleon.')]],
  ['Contact', [p('Questions about these terms: ', contact(), '.')]],
]);

export const safety = page('Safety', () => [
  ['What other people can see', [p('Your leaderboard name and Daily Challenge score. In a party, also your party name, character and score. There’s no chat, no messages, no profiles and no photos.')]],
  ['Choosing a name', [p('Use a nickname. Don’t include your full name, school, address, phone number or anything else private. Names can’t include:'),
    list('swearing, sexual words or slurs', 'hate, threats, bullying or support for violence', 'someone else’s private information', 'adverts or links')]],
  ['How names are checked', [p('A filter blocks rude names, including common disguises. No filter is perfect, so we can also remove a name by hand.')]],
  ['Parties', [p('Open parties can be joined by anyone. To play only with people you know, turn off “Show in open parties” and share the code. The host can remove a player, who then can’t come back. You can leave at any time.')]],
  ['Reporting something', [p('If you see a name that shouldn’t be there, or anything else that worries you, write to ', contact(), '. Say which day’s leaderboard or which party it was in. We’ll look at it and remove it if it breaks the rules.')]],
  ['If someone is in danger', [p('Contact your local emergency services first.')]],
  ['Taking breaks', [p('Streaks are only for fun. Missing a day costs nothing but the number.')]],
]);
