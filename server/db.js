// Storage for players, attempts and missing-answer reports, using Node's built-in SQLite.
// "mode" and "group_id" are there so friend groups and multiplayer can be added later
// without changing the existing tables.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function openDatabase(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY, secret_hash TEXT NOT NULL, name TEXT NOT NULL, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id),
      mode TEXT NOT NULL DEFAULT 'daily', challenge TEXT NOT NULL, group_id TEXT,
      started_at INTEGER NOT NULL, finished_at INTEGER,
      score INTEGER, correct INTEGER, submitted INTEGER, rounds TEXT,
      UNIQUE (player_id, mode, challenge)
    );
    CREATE INDEX IF NOT EXISTS attempts_board ON attempts (mode, challenge, score DESC, finished_at);
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY, question_id TEXT NOT NULL, answer TEXT NOT NULL, answer_key TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '', count INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'new', first_at INTEGER NOT NULL, last_at INTEGER NOT NULL,
      UNIQUE (question_id, answer_key)
    );
  `);
  // Google accounts: each is one player, used from any number of browsers, with their progress
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      google_id TEXT PRIMARY KEY, player_id TEXT NOT NULL UNIQUE REFERENCES players(id), created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS devices (
      secret_hash TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id), created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS progress (
      player_id TEXT PRIMARY KEY REFERENCES players(id), data TEXT NOT NULL, revision INTEGER NOT NULL, updated_at INTEGER NOT NULL
    );
  `);
  return db;
}
