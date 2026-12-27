import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../server/db.js';
import { createApi, ONLINE_MS } from '../server/api.js';

test('the online count is real people, counted once, who drop off after leaving', () => {
  let time = Date.parse('2026-12-28T10:00:00Z');
  const api = createApi(openDatabase(':memory:'), { now: () => time });
  const checkIn = (n) => api['POST /api/online']({ body: { playerId: `player-number-${n}-abcdef` } }).online;
  assert.equal(checkIn(1), 1);
  assert.equal(checkIn(1), 1); // a second tab or a refresh isn't another person
  assert.equal(checkIn(2), 2);
  time += ONLINE_MS - 1000;
  assert.equal(checkIn(1), 2);
  time += 2000;
  assert.equal(checkIn(1), 1); // the second player has gone
  assert.throws(() => api['POST /api/online']({ body: {} }), (e) => e.status === 400);
});
