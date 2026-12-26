// Google accounts. An account is a player that several browsers may use, plus their saved progress.
// The only personal detail kept is the ID number Google gives us: no email, name or photo.
import { randomUUID } from 'node:crypto';
import { checkProgress, emptyProgress, mergeProgress } from '../public/js/core/progress.js';
import { defaultName, nameKeeper } from './names.js';

export function accountRoutes({ db, need, signIn, hashOf, findPlayer, verifyGoogle, now }) {
  const sql = {
    byGoogle: db.prepare('SELECT * FROM accounts WHERE google_id = ?'),
    byPlayer: db.prepare('SELECT * FROM accounts WHERE player_id = ?'),
    add: db.prepare('INSERT INTO accounts (google_id, player_id, created_at) VALUES (?, ?, ?)'),
    addDevice: db.prepare('INSERT INTO devices (secret_hash, player_id, created_at) VALUES (?, ?, ?) ON CONFLICT (secret_hash) DO UPDATE SET player_id = excluded.player_id'),
    dropDevice: db.prepare('DELETE FROM devices WHERE secret_hash = ? AND player_id = ?'),
    dropSecret: db.prepare("UPDATE players SET secret_hash = '' WHERE id = ? AND secret_hash = ?"),
    attempts: db.prepare('SELECT * FROM attempts WHERE player_id = ?'),
    moveAttempt: db.prepare('UPDATE attempts SET player_id = ? WHERE id = ?'),
    dropAttempt: db.prepare('DELETE FROM attempts WHERE id = ?'),
    progress: db.prepare('SELECT * FROM progress WHERE player_id = ?'),
    saveProgress: db.prepare(`INSERT INTO progress (player_id, data, revision, updated_at) VALUES (?, ?, ?, ?)
      ON CONFLICT (player_id) DO UPDATE SET data = excluded.data, revision = excluded.revision, updated_at = excluded.updated_at`),
  };
  const { setName } = nameKeeper(db);
  /** All of it happens, or none of it. */
  function together(work) {
    db.exec('BEGIN IMMEDIATE');
    try { const result = work(); db.exec('COMMIT'); return result; } catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  const chosenName = (player) => (player.name === defaultName(player.id) ? '' : player.name);
  const remove = (playerId) => {
    for (const table of ['attempts', 'devices', 'progress', 'accounts']) db.prepare(`DELETE FROM ${table} WHERE player_id = ?`).run(playerId);
    db.prepare('DELETE FROM players WHERE id = ?').run(playerId);
  };

  /** Moves a signed-out player's scores into an account. Each day still counts once: the first one finished. */
  function absorb(guest, target) {
    const theirs = new Map(sql.attempts.all(target.id).map((a) => [a.mode + a.challenge, a]));
    for (const mine of sql.attempts.all(guest.id)) {
      const other = theirs.get(mine.mode + mine.challenge);
      if (other && (other.finished_at ?? Infinity) <= (mine.finished_at ?? Infinity)) continue;
      if (other) sql.dropAttempt.run(other.id);
      sql.moveAttempt.run(target.id, mine.id);
    }
    remove(guest.id); // first, so its name is free to move
    if (!chosenName(target) && chosenName(guest)) setName(target.id, guest.name);
  }

  function signedIn(body) {
    const player = signIn(body, false);
    need(sql.byPlayer.get(player.id), 403, 'Not signed in');
    return player;
  }

  return {
    'POST /api/account/google': async ({ body }) => {
      const googleId = await verifyGoogle(body.credential);
      need(googleId, 401, 'Google sign-in didn’t work. Please try again.');
      return together(() => {
        const existed = Boolean(findPlayer(body.playerId));
        const here = signIn(body, true); // also proves this browser owns the player it is using now
        const taken = sql.byPlayer.get(here.id);
        const account = sql.byGoogle.get(googleId);
        let id = account?.player_id;
        if (!account) {
          id = here.id;
          if (taken) { // this browser was using someone else's account: start a separate player
            id = randomUUID();
            signIn({ playerId: id, secret: randomUUID() }, true);
          }
          sql.add.run(googleId, id, now());
        } else if (here.id !== id && !taken) absorb(here, findPlayer(id));
        sql.addDevice.run(hashOf(body.secret), id, now());
        return { playerId: id, name: chosenName(findPlayer(id)), isNew: !account, existed };
      });
    },

    // The browser sends what changed. It gets everything back only if another device has added something.
    'POST /api/sync': ({ body }) => together(() => {
      const player = signedIn(body);
      const row = sql.progress.get(player.id);
      const before = row?.data ?? JSON.stringify(emptyProgress());
      const after = JSON.stringify(mergeProgress(JSON.parse(before), checkProgress(body.changes)));
      let revision = row?.revision ?? 0;
      if (after !== before) sql.saveProgress.run(player.id, after, ++revision, now());
      const upToDate = body.revision === (row?.revision ?? 0);
      return { revision, name: chosenName(player), ...(!upToDate && { progress: JSON.parse(after) }) };
    }),

    'POST /api/account/signout': ({ body }) => {
      const player = signedIn(body);
      sql.dropDevice.run(hashOf(body.secret), player.id);
      sql.dropSecret.run(player.id, hashOf(body.secret));
      return { ok: true };
    },

    'POST /api/account/delete': ({ body }) => together(() => {
      remove(signedIn(body).id);
      return { ok: true };
    }),
  };
}
