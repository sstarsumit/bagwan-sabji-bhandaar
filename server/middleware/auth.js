import { verifyToken } from '../utils/token.js';
import { verifyAdminToken } from '../utils/adminToken.js';
import { findUserById, toPublicUser } from '../repositories/userRepo.js';
import { AdminSession } from '../models/AdminSession.js';
import { isDatabaseConnected } from '../config/db.js';
import { hasPermission, permissionsFor, roleLabel } from '../config/roles.js';

function readToken(req) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

/** Attaches req.user when a valid customer token is present; never blocks the request. */
export async function optionalAuth(req, _res, next) {
  const token = readToken(req);
  if (!token) return next();
  const userId = verifyToken(token);
  if (!userId) return next();
  const user = await findUserById(userId);
  if (user) req.user = toPublicUser(user);
  next();
}

/** Rejects the request unless a valid customer session token is present. */
export async function requireAuth(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ error: 'Please sign in to continue' });
  const userId = verifyToken(token);
  if (!userId) return res.status(401).json({ error: 'Session expired, please sign in again' });
  const user = await findUserById(userId);
  if (!user) return res.status(401).json({ error: 'Account no longer exists' });
  req.user = toPublicUser(user);
  next();
}

/**
 * Admin gate: valid admin JWT + active, non-expired server session + admin account.
 * Customer tokens are never accepted here.
 */
export async function requireAdmin(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ error: 'Admin sign-in required', code: 'ADMIN_AUTH_REQUIRED' });

  const payload = verifyAdminToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Admin session expired. Please sign in again.', code: 'SESSION_EXPIRED' });
  }

  if (!isDatabaseConnected()) {
    return res.status(503).json({ error: 'Admin panel needs MongoDB. Start MongoDB and restart the API.' });
  }

  const session = await AdminSession.findOne({ jti: payload.jti }).lean();
  if (!session || session.expiresAt.getTime() <= Date.now()) {
    return res.status(401).json({ error: 'Admin session expired. Please sign in again.', code: 'SESSION_EXPIRED' });
  }

  const user = await findUserById(payload.sub);
  if (!user || user.role !== 'admin' || !user.adminRole) {
    return res.status(403).json({ error: 'This account no longer has admin access' });
  }

  req.admin = {
    id: user.id,
    name: user.name,
    email: user.email,
    adminRole: user.adminRole,
    roleLabel: roleLabel(user.adminRole),
    permissions: permissionsFor(user.adminRole),
    jti: payload.jti
  };
  next();
}

/** Module-level permission check. Must run after requireAdmin. */
export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.admin) return res.status(401).json({ error: 'Admin sign-in required' });
    if (!hasPermission(req.admin.adminRole, permission)) {
      return res.status(403).json({
        error: `Your role (${req.admin.roleLabel}) does not have access to this module`
      });
    }
    next();
  };
}
