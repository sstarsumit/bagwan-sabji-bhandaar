import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { issueToken } from '../utils/token.js';
import { requireAuth } from '../middleware/auth.js';
import {
  findUserByEmail,
  findUserByPhone,
  findUserById,
  createUser,
  updateProfile,
  saveAddresses,
  toPublicUser,
  normalizeEmail,
  normalizePhone
} from '../repositories/userRepo.js';
import { listOrdersByUser } from '../repositories/orderRepo.js';

const router = Router();
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sanitizeCoord(value, fallback) {
  if (value === undefined) return fallback ?? null;
  if (value === null || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

const sanitizeAddress = (body, existing = {}) => ({
  id: existing.id ?? randomUUID(),
  label: String(body.label ?? existing.label ?? 'Home').trim().slice(0, 24) || 'Home',
  line1: String(body.line1 ?? existing.line1 ?? '').trim().slice(0, 120),
  line2: String(body.line2 ?? existing.line2 ?? '').trim().slice(0, 120),
  city: String(body.city ?? existing.city ?? '').trim().slice(0, 60),
  state: String(body.state ?? existing.state ?? '').trim().slice(0, 60),
  pincode: String(body.pincode ?? existing.pincode ?? '').trim().slice(0, 10),
  landmark: String(body.landmark ?? existing.landmark ?? '').trim().slice(0, 120),
  houseNumber: String(body.houseNumber ?? existing.houseNumber ?? '').trim().slice(0, 30),
  street: String(body.street ?? existing.street ?? '').trim().slice(0, 120),
  locality: String(body.locality ?? existing.locality ?? '').trim().slice(0, 120),
  fullAddress: String(body.fullAddress ?? existing.fullAddress ?? '').trim().slice(0, 300),
  latitude: sanitizeCoord(body.latitude, existing.latitude),
  longitude: sanitizeCoord(body.longitude, existing.longitude),
  isDefault: Boolean(body.isDefault ?? existing.isDefault ?? false)
});

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, phone, password } = req.body ?? {};
    const cleanName = String(name ?? '').trim();
    const cleanEmail = normalizeEmail(email);

    if (cleanName.length < 2) return res.status(400).json({ error: 'Please enter your full name' });
    if (!EMAIL_PATTERN.test(cleanEmail)) return res.status(400).json({ error: 'Enter a valid email address' });
    if (String(password ?? '').length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const existing = await findUserByEmail(cleanEmail);
    if (existing) return res.status(409).json({ error: 'An account with this email already exists' });

    const user = await createUser({
      name: cleanName,
      email: cleanEmail,
      phone: String(phone ?? '').trim().slice(0, 15),
      passwordHash: hashPassword(password)
    });

    res.status(201).json({ token: issueToken(user.id), user });
  } catch (error) {
    next(error);
  }
});

/** Builds the default address saved from the simple mobile + address sign-in. */
function loginAddress(text) {
  const full = text.slice(0, 300);
  const pinMatch = full.match(/\b(\d{6})\b/);
  return {
    id: randomUUID(),
    label: 'Home',
    line1: full.slice(0, 120),
    line2: '',
    city: '',
    state: '',
    pincode: pinMatch ? pinMatch[1] : '',
    landmark: '',
    houseNumber: '',
    street: '',
    locality: '',
    fullAddress: full,
    latitude: null,
    longitude: null,
    isDefault: true
  };
}

async function phoneLogin(req, res, next) {
  try {
    const body = req.body ?? {};
    const phone = normalizePhone(body.phone);
    const addressText = String(body.address ?? '').trim().replace(/\s+/g, ' ');

    if (phone.length !== 10) {
      return res.status(400).json({ error: 'Enter a valid 10-digit mobile number' });
    }
    if (addressText.length < 8) {
      return res.status(400).json({ error: 'Enter your full delivery address' });
    }
    if (addressText.length > 300) {
      return res.status(400).json({ error: 'Address is too long. Keep it under 300 characters.' });
    }

    let user = await findUserByPhone(phone);
    if (!user) {
      try {
        const created = await createUser({
          name: '',
          email: `${phone}@customers.local`,
          phone,
          passwordHash: ''
        });
        user = await findUserById(created.id);
      } catch (error) {
        // Two first-time logins at the same moment: use the account that won.
        user = await findUserByPhone(phone);
        if (!user) throw error;
      }
    }
    if (!user) return res.status(500).json({ error: 'Could not open your account. Please try again.' });

    const current = user.addresses ?? [];
    const wanted = addressText.toLowerCase();
    const same = current.find(a => String(a.fullAddress || a.line1 || '').trim().replace(/\s+/g, ' ').toLowerCase() === wanted);
    let fresh = user;

    if (!same) {
      const others = current.filter(a => !a.isDefault).map(a => ({ ...a, isDefault: false }));
      fresh = (await saveAddresses(user.id, [loginAddress(addressText), ...others])) ?? user;
    } else if (!current.some(a => a.isDefault) || !same.isDefault) {
      const next = current.map(a => ({ ...a, isDefault: a.id === same.id }));
      fresh = (await saveAddresses(user.id, next)) ?? user;
    }

    return res.json({ token: issueToken(fresh.id), user: toPublicUser(fresh) });
  } catch (error) {
    next(error);
  }
}

router.post('/login', async (req, res, next) => {
  try {
    const body = req.body ?? {};
    // Simple customer sign-in: mobile number + delivery address.
    if (body.phone !== undefined || body.address !== undefined) {
      return phoneLogin(req, res, next);
    }
    // Old email + password sign-in is still accepted.
    const { email, password } = body;
    const user = await findUserByEmail(email);
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    res.json({ token: issueToken(user.id), user: toPublicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const updated = await updateProfile(req.user.id, req.body ?? {});
    if (!updated) return res.status(404).json({ error: 'Account not found' });
    res.json({ user: updated });
  } catch (error) {
    next(error);
  }
});

router.get('/addresses', requireAuth, (req, res) => {
  res.json({ data: req.user.addresses });
});

router.post('/addresses', requireAuth, async (req, res, next) => {
  try {
    const address = sanitizeAddress(req.body ?? {});
    if (address.line1.length < 4) {
      return res.status(400).json({ error: 'Address line 1 is required' });
    }

    const addresses = [...req.user.addresses];
    if (addresses.length === 0) address.isDefault = true;
    if (address.isDefault) addresses.forEach(a => (a.isDefault = false));
    addresses.push(address);

    const user = await saveAddresses(req.user.id, addresses);
    res.status(201).json({ user, addresses: user?.addresses ?? [], address });
  } catch (error) {
    next(error);
  }
});

router.patch('/addresses/:id', requireAuth, async (req, res, next) => {
  try {
    const current = req.user.addresses.find(a => a.id === req.params.id);
    if (!current) return res.status(404).json({ error: 'Address not found' });

    const updated = sanitizeAddress(req.body ?? {}, current);
    let addresses = req.user.addresses.map(a => (a.id === current.id ? updated : a));
    if (updated.isDefault) addresses = addresses.map(a => ({ ...a, isDefault: a.id === updated.id }));

    const user = await saveAddresses(req.user.id, addresses);
    res.json({ user, addresses: user?.addresses ?? [] });
  } catch (error) {
    next(error);
  }
});

router.delete('/addresses/:id', requireAuth, async (req, res, next) => {
  try {
    let addresses = req.user.addresses.filter(a => a.id !== req.params.id);
    if (addresses.length && !addresses.some(a => a.isDefault)) {
      addresses = addresses.map((a, index) => ({ ...a, isDefault: index === 0 }));
    }
    const user = await saveAddresses(req.user.id, addresses);
    res.json({ user, addresses: user?.addresses ?? [] });
  } catch (error) {
    next(error);
  }
});

router.get('/orders', requireAuth, async (req, res, next) => {
  try {
    const orders = await listOrdersByUser(req.user.id);
    res.json({ data: orders });
  } catch (error) {
    next(error);
  }
});

export default router;
