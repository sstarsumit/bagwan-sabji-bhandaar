import { createHmac, timingSafeEqual } from 'node:crypto';

const SECRET = process.env.AUTH_SECRET || 'bagwan-sabji-bhandaar-dev-secret';
const TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');

function sign(payload) {
  return createHmac('sha256', SECRET).update(payload).digest('base64url');
}

export function issueToken(userId) {
  const now = Math.floor(Date.now() / 1000);
  const payload = encode({ sub: String(userId), iat: now, exp: now + TTL_SECONDS });
  return `${payload}.${sign(payload)}`;
}

/** Returns the user id for a valid, unexpired token, otherwise null. */
export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;

  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.sub || !data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data.sub;
  } catch {
    return null;
  }
}

export const TOKEN_TTL_SECONDS = TTL_SECONDS;
