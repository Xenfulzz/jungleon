// Runs the game: node server/index.js, then open http://localhost:4173
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GOOGLE_CLIENT_ID, SERVER } from '../public/js/config.js';
import { openDatabase } from './db.js';
import { createApi, ApiError } from './api.js';

const ROOT = fileURLToPath(new URL('../public', import.meta.url));
// Railway sets these by itself, so nothing needs filling in there apart from adding a volume (its permanent storage).
const RAILWAY = Boolean(process.env.RAILWAY_ENVIRONMENT_NAME ?? process.env.RAILWAY_PROJECT_ID);
const VOLUME = process.env.RAILWAY_VOLUME_MOUNT_PATH;
const DATA = process.env.DATABASE_FILE ?? (VOLUME && join(VOLUME, 'game.db')) ?? fileURLToPath(new URL('../data/game.db', import.meta.url));
const PORT = Number(process.env.PORT ?? 4173);
// On your own computer only you can reach it. Hosting services set PORT, which opens it up.
const HOST = process.env.HOST ?? (RAILWAY || (process.env.PORT && process.env.NODE_ENV === 'production') ? '0.0.0.0' : '127.0.0.1');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};

const api = createApi(openDatabase(DATA));

// Behind a hosting service every request seems to come from the host itself. TRUST_PROXY=1 reads the
// player's address from the host's note instead. Only turn it on there: anyone else could fake the note.
// Railway writes its note in X-Real-IP.
const PROXY = process.env.TRUST_PROXY === '1';
const addressOf = (req) => (RAILWAY ? req.headers['x-real-ip'] : PROXY && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;

// A simple brake on abuse: 60 writes per minute per address. Parties ask for news every second and open
// games check in every 30 seconds, and many players may share one address, so those have their own, higher limits.
const OFTEN = { '/api/party/poll': 1500, '/api/online': 600 };
const recent = new Map();
setInterval(() => recent.clear(), 60_000).unref();
const tooMany = (who, most) => { const n = (recent.get(who) ?? 0) + 1; recent.set(who, n); return n > most; };

async function readBody(req, limit) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > limit) throw new ApiError(413, 'Too much data');
  }
  try { return JSON.parse(text) ?? {}; } catch { throw new ApiError(400, 'Bad request'); }
}

async function handleApi(req, res, url) {
  // Lets the game's own website use this server from its different address, and no other site.
  const { origin } = req.headers;
  const shared = { Vary: 'Origin', ...(SERVER.sites.includes(origin) && { 'Access-Control-Allow-Origin': origin }) };
  if (req.method === 'OPTIONS') return res.writeHead(204, { ...shared, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '7200' }).end();
  const send = (status, data) => res.writeHead(status, { ...shared, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(data));
  try {
    const action = api[`${req.method} ${url.pathname}`];
    if (!action) throw new ApiError(404, 'Not found');
    const often = OFTEN[url.pathname];
    if (req.method === 'POST' && tooMany(addressOf(req) + (often ? url.pathname : ''), often ?? 60)) throw new ApiError(429, 'Slow down a little');
    const limit = url.pathname === '/api/sync' ? 4_000_000 : 80_000; // saved progress can be large
    send(200, await action({ query: url.searchParams, body: req.method === 'POST' ? await readBody(req, limit) : null }));
  } catch (error) {
    if (!(error instanceof ApiError)) console.error(error);
    send(error.status ?? 500, { error: error instanceof ApiError ? error.message : 'Something went wrong' });
  }
}

const zipped = new Map();
async function handleFile(req, res, url) {
  let path = decodeURIComponent(url.pathname);
  if (path === '/' || !extname(path)) path = '/index.html';
  const file = normalize(join(ROOT, path));
  if (!file.startsWith(ROOT + sep)) return res.writeHead(403).end();
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
  const tag = `"${info.size}-${Math.round(info.mtimeMs)}"`;
  const headers = {
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', ETag: tag, 'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff', // Google sign-in needs the looser one while testing on your own computer
    'Referrer-Policy': /^localhost(:|$)/.test(req.headers.host ?? '') ? 'no-referrer-when-downgrade' : 'strict-origin-when-cross-origin',
  };
  if (req.headers['if-none-match'] === tag) return res.writeHead(304, headers).end();
  if (/gzip/.test(req.headers['accept-encoding'] ?? '') && /text|javascript|svg/.test(headers['Content-Type'])) {
    if (zipped.get(file)?.tag !== tag) zipped.set(file, { tag, body: gzipSync(await readFile(file)) });
    return res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' }).end(zipped.get(file).body);
  }
  res.writeHead(200, headers).end(await readFile(file));
}

const server = createServer((req, res) => {
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { return res.writeHead(400).end(); }
  const job = url.pathname.startsWith('/api/') ? handleApi(req, res, url) : handleFile(req, res, url);
  job.catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); });
});
server.on('error', (error) => {
  if (error.code !== 'EADDRINUSE') throw error;
  console.log(`Port ${PORT} is already in use. Jungleon is probably running already: try opening http://localhost:${PORT}`);
  process.exit(1);
});
server.listen(PORT, HOST, () => {
  console.log(`Jungleon is running at http://localhost:${PORT}`);
  if (RAILWAY && !VOLUME && !process.env.DATABASE_FILE) console.log('WARNING: no volume is attached, so scores will be lost at the next update. Add one in Railway.');
  if (!GOOGLE_CLIENT_ID) console.log('Google sign-in is off. The README explains how to turn it on.');
});
