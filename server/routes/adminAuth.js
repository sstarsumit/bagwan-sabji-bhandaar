import { Router } from 'express';
import { isDatabaseConnected } from '../config/db.js';
import { AdminSession } from '../models/AdminSession.js';
import { ADMIN_ROLE_KEYS, permissionsFor, roleLabel } from '../config/roles.js';
import { findUserByEmail, verifyAdminPassword, toPublicUser } from '../repositories/userRepo.js';
import { signAdminToken, ADMIN_SESSION_HOURS } from '../utils/adminToken.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

// Small in-memory throttle against password guessing.
const attempts = new Map();
const MAX_ATTEMPTS = 8;
const LOCK_MS = 10 * 60 * 1000;

function throttleKey(req, email) {
  return `${req.ip}:${String(email || '').toLowerCase()}`;
}

function isLocked(key) {
  const entry = attempts.get(key);
  if (!entry) return false;
  if (entry.until && entry.until > Date.now()) return true;
  if (entry.until && entry.until <= Date.now()) attempts.delete(key);
  return false;
}

function recordFailure(key) {
  const entry = attempts.get(key) ?? { count: 0, until: 0 };
  entry.count += 1;
  if (entry.count >= MAX_ATTEMPTS) {
    entry.until = Date.now() + LOCK_MS;
    entry.count = 0;
  }
  attempts.set(key, entry);
}

function adminPayload(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    adminRole: user.adminRole,
    roleLabel: roleLabel(user.adminRole),
    permissions: permissionsFor(user.adminRole)
  };
}

/**
 * Admin login only. There is deliberately no admin registration endpoint:
 * staff accounts are created by the owner with the CLI script or seed.
 */
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    const key = throttleKey(req, email);
    if (isLocked(key)) {
      return res.status(429).json({ error: 'Too many attempts. Please wait 10 minutes and try again.' });
    }
    if (!isDatabaseConnected()) {
      return res.status(503).json({ error: 'Admin panel needs MongoDB. Start MongoDB and restart the API.' });
    }

    const user = await findUserByEmail(email);
    const valid =
      user &&
      user.role === 'admin' &&
      ADMIN_ROLE_KEYS.includes(user.adminRole) &&
      verifyAdminPassword(password, user.passwordHash);

    if (!valid) {
      recordFailure(key);
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    attempts.delete(key);
    const { token, jti, expiresAt } = signAdminToken({
      userId: user.id,
      adminRole: user.adminRole,
      adminName: user.name
    });
    await AdminSession.create({ jti, userId: String(user.id), adminRole: user.adminRole, expiresAt });
    res.json({ token, expiresAt, sessionHours: ADMIN_SESSION_HOURS, admin: adminPayload(toPublicUser(user)) });
  } catch (error) {
    next(error);
  }
});

router.get('/me', requireAdmin, (req, res) => {
  res.json({ admin: req.admin });
});

router.post('/logout', requireAdmin, async (req, res, next) => {
  try {
    await AdminSession.deleteOne({ jti: req.admin.jti });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

export default router;
