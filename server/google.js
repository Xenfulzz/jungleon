// Checks that a sign-in really came from Google. Google signs each one with a private key, and
// we check that signature against its public keys. No password ever reaches this server.
import { createPublicKey, verify } from 'node:crypto';

const KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];
const LEEWAY = 60_000; // for clocks that are slightly out

async function download() {
  const res = await fetch(KEYS_URL, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error('Google’s keys could not be loaded: ' + res.status);
  const seconds = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 3600);
  return { keys: (await res.json()).keys, lasts: seconds * 1000 };
}

/** Returns a function that turns a Google credential into that person's Google ID, or null if it isn't genuine. */
export function googleVerifier({ clientId, fetchKeys = download, now = Date.now }) {
  let keys = new Map();
  let staleAt = 0;
  let fetchedAt = -Infinity;

  async function keyFor(kid) {
    // Google changes its keys now and then. Look again for an unknown one, but not constantly.
    if (now() >= staleAt || (!keys.has(kid) && now() - fetchedAt > 60_000)) {
      const got = await fetchKeys();
      keys = new Map(got.keys.map((k) => [k.kid, createPublicKey({ key: k, format: 'jwk' })]));
      fetchedAt = now();
      staleAt = now() + got.lasts;
    }
    return keys.get(kid);
  }

  return async function check(credential) {
    if (!clientId || typeof credential !== 'string' || credential.length > 5000) return null;
    const parts = credential.split('.');
    if (parts.length !== 3) return null;
    let head, claims;
    try { [head, claims] = parts.slice(0, 2).map((p) => JSON.parse(Buffer.from(p, 'base64url').toString())); } catch { return null; }
    if (head?.alg !== 'RS256' || typeof head.kid !== 'string' || !claims) return null;
    const key = await keyFor(head.kid);
    if (!key || !verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), key, Buffer.from(parts[2], 'base64url'))) return null;
    const genuine = claims.aud === clientId && ISSUERS.includes(claims.iss)
      && claims.exp * 1000 > now() - LEEWAY && claims.iat * 1000 < now() + LEEWAY;
    return genuine && typeof claims.sub === 'string' && claims.sub ? claims.sub : null;
  };
}
