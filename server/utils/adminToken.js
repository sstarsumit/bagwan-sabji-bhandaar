import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';

const SECRET = process.env.ADMIN_JWT_SECRET || process.env.AUTH_SECRET || 'bagwan-admin-dev-secret';
export const ADMIN_SESSION_HOURS = Number(process.env.ADMIN_SESSION_HOURS) || 8;

/** Signs a short-lived admin JWT. Includes a jti so the session can be revoked on logout. */
export function signAdminToken({ userId, adminRole, adminName }) {
  const jti = randomUUID();
  const token = jwt.sign(
    { sub: String(userId), role: 'admin', adminRole, name: adminName, jti, type: 'admin' },
    SECRET,
    { expiresIn: `${ADMIN_SESSION_HOURS}h`, issuer: 'bagwan-sabji-bhandaar' }
  );
  return { token, jti, expiresAt: new Date(Date.now() + ADMIN_SESSION_HOURS * 3600 * 1000) };
}

export function verifyAdminToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, SECRET, { issuer: 'bagwan-sabji-bhandaar' });
    if (!payload || payload.type !== 'admin' || payload.role !== 'admin' || !payload.jti) return null;
    return payload;
  } catch {
    return null;
  }
}
