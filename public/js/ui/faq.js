import { GAME, RULES } from '../config.js';
import { BANK } from '../data/index.js';
import { canSignIn } from '../account.js';
import { el, number } from './dom.js';
import { rarityTable, topBar } from './shell.js';
import { rankLadder } from './ranks.js';

export function faq() {
  const answers = BANK.reduce((n, q) => n + q.answers.length, 0);
  const p = (...text) => el('p', {}, ...text);
  const topics = [
    ['daily', 'How do daily challenges work?', [
      p(`Everyone gets the same ${RULES.rounds} categories each day, from ${RULES.rounds} different subjects. Every day has ${RULES.mix.E} gentler categories, ${RULES.mix.M} in the middle and ${RULES.mix.H} tough ones. A category can’t come back for at least ${RULES.noRepeatDays} days.`),
      p('A new challenge starts at midnight UTC. The answers, rarity values and GEMs are fixed in advance, so nobody plays an easier version.'),
      p('You get one official attempt a day. After each category you can look through the answers for as long as you like, and the next one starts when you say so. Once a round is running, though, its 25 seconds can’t be paused: refreshing or leaving doesn’t stop them. Everything you’ve entered is saved.')]],
    ['modes', 'What are the other modes?', [
      p('Unlimited gives you random sets of seven, one after another. It keeps its own best set and best run. Practice lets you play one category at a time, and Past challenges lets you replay an earlier day.'),
      p('None of them can change your daily score, streak or place on the leaderboard. Categories from today’s challenge and the week ahead are left out of Unlimited and Practice, so they aren’t spoiled.')]],
    ['party', 'How do parties work?', [
      p('Up to eight people play the same seven categories at the same time. Create a party and share its code, or join one from the list, where the fullest parties with room come first. Everyone starts with a random name and can change it in the lobby.'),
      p('The host starts the game and can remove players. After each category there are 20 seconds to look at the answers, or the host can move on sooner. If the host leaves, someone else takes over.'),
      p('You unlock more characters by playing, and more colours with daily streaks. They’re only for show. Parties don’t change your streak, records, rank or GEM collection.')]],
    ['ranks', 'How do ranks work?', [
      p('Your rating runs from 0 to 1,000 and shows how well you play Jungleon. It isn’t an IQ score or a measure of intelligence. Each finished Daily Challenge or Unlimited set is marked on:'),
      el('ul', {}, el('li', {}, 'points scored (50%)'), el('li', {}, 'how rare your answers were (20%)'), el('li', {}, 'GEMs found (15%)'), el('li', {}, 'scoring evenly across all seven categories (15%)')),
      p('Your rating is the average of your last ten sets. Playing more doesn’t raise it, and it can go down as well as up. The first few sets count for a little less, until there are five to go on.'),
      rankLadder(-1)]],
    ['answers', 'Where do the answers come from?', [
      p(`There are ${number(BANK.length)} categories and ${number(answers)} accepted answers, all stored before you play. Nothing is judged on the spot.`),
      p('Closed lists, such as countries, chemical elements or Grand Slam champions, were built to be complete up to a recorded date. Many were compared with public data, mainly Wikidata, to find mistakes and gaps.'),
      p('Open lists, such as things with wheels, can never be finished. They aim to cover what a reasonable person would say, and they grow when players report what’s missing.')]],
    ['rarity', 'How is rarity decided?', [
      p('By how familiar an answer is, not by how many players typed it. Two things are blended for each one:'),
      el('ul', {},
        el('li', {}, 'A hand-set level: is this one of the first things people say, or one of the last?'),
        el('li', {}, 'A measured level. For people, places and titles, that’s how many language editions of Wikipedia cover it. For everyday words, it’s how often the word is spoken in film and TV subtitles.')),
      rarityTable(),
      p('The values are set in advance and are the same for everyone, whenever they play.')]],
    ['gems', 'What makes an answer a GEM?', [
      p(`Every category has exactly one GEM, worth ${RULES.gemPoints} points. It’s picked by hand, and it often isn’t the rarest answer. A good GEM is one that makes you grin when it lands: surprising, a bit clever, and something you really could think of in 25 seconds.`),
      p('After each round you’ll see the GEM and why it was picked. The ones you find in Daily Challenges and Unlimited are kept in your GEM collection, on the Stats page.')]],
    ['spelling', 'How forgiving is the spelling?', [
      p('Capital letters, accents, punctuation, “the” and plurals don’t matter. British and American spellings both count, and so do common short forms, such as UK for United Kingdom.'),
      p('Small typos are fixed too, as long as it’s clear what you meant. “Guatir” and “gitar” both count as guitar, and longer words get a little more leeway. The first letter has to be right, and answers of four letters or fewer need the right spelling.'),
      p('If your typo is just as close to two answers, the game won’t guess. It won’t change a real answer to something else either, so “Austria” never turns into “Australia”.'),
      p('Categories about spelling itself, such as rhymes, need the exact word.')]],
    ['twice', 'Can two names for the same thing both score?', [
      p('No. Holland and the Netherlands are one answer, so the second is marked as already submitted. It doesn’t cost points.')]],
    ['missing', 'My answer should have counted. What can I do?', [
      p('Report it. After each round, anything you typed that wasn’t accepted is listed, and one tap reports it. You can also open the full list and type in an answer you thought of later.'),
      p('Reports are counted and reviewed, and good ones are added for future days. Scores that are already in don’t change.')]],
    ['accuracy', 'Do wrong answers cost anything?', [
      p('No points and no time. They only lower the accuracy figure on your results, so guess freely.')]],
    ['board', 'How does the leaderboard work?', [
      p('Finished challenges are sent to the game’s server, which marks your answers again and checks the timing before adding your score. Ties go to whoever finished first.'),
      p('Only Daily Challenges are sent. Your statistics, ranks, GEMs and Unlimited records are saved in this browser, so they don’t follow you to another device' + (canSignIn() ? ' unless you sign in with Google in Settings.' : '.')),
      p('Choose a name to join it: press “Join leaderboard” on your results. Until then your score is kept, but not shown to anyone.'),
      p('Every name on the leaderboard belongs to one player. Capitals, spaces and accents don’t make it a different name.'),
      p('If the server can’t be reached you can still play. The result is saved on your device, and the game tells you it isn’t on the leaderboard.')]],
  ];
  return { stop: 0, view: el('div.page', {}, topBar(),
    el('main.sheet.faq', { id: 'main', tabindex: -1 }, el('h1', {}, 'Questions about ' + GAME.name[0] + GAME.name.slice(1).toLowerCase()),
      topics.map(([id, title, body]) => el('section', { id: 'faq-' + id }, el('h2', {}, title), body)))) };
}
