import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { isDatabaseConnected } from '../config/db.js';
import { User } from '../models/User.js';
import { ADMIN_ROLE_KEYS } from '../config/roles.js';

/** In-memory users, used when MongoDB is unavailable. */
const memory = { users: [] };

const publicShape = user => ({
  id: user.id ?? String(user._id),
  name: user.name,
  email: user.email,
  phone: user.phone ?? '',
  role: user.role ?? 'customer',
  adminRole: user.adminRole ?? null,
  addresses: user.addresses ?? [],
  createdAt: user.createdAt
});

export function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

/** Keeps the last 10 digits of an Indian mobile number. */
export function normalizePhone(phone) {
  let digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(-10);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

/** Finds a customer account by mobile number. Admin accounts are never matched. */
export async function findUserByPhone(phone) {
  const digits = normalizePhone(phone);
  if (digits.length !== 10) return null;
  if (isDatabaseConnected()) {
    const doc = await User.findOne({ role: 'customer', phone: new RegExp(`${digits}$`) })
      .select('+passwordHash')
      .lean();
    return doc ? { ...doc, id: String(doc._id) } : null;
  }
  return memory.users.find(u => (u.role ?? 'customer') === 'customer' && normalizePhone(u.phone) === digits) ?? null;
}

export async function findUserByEmail(email) {
  const normalized = normalizeEmail(email);
  if (isDatabaseConnected()) {
    const doc = await User.findOne({ email: normalized }).select('+passwordHash').lean();
    return doc ? { ...doc, id: String(doc._id) } : null;
  }
  return memory.users.find(u => u.email === normalized) ?? null;
}

export async function findUserById(id) {
  if (isDatabaseConnected()) {
    if (!mongoose.Types.ObjectId.isValid(String(id))) return null;
    const doc = await User.findById(id).lean();
    return doc ? { ...doc, id: String(doc._id) } : null;
  }
  return memory.users.find(u => u.id === String(id)) ?? null;
}

export async function createUser({ name, email, phone, passwordHash }) {
  const normalized = normalizeEmail(email);
  if (isDatabaseConnected()) {
    const created = await User.create({ name, email: normalized, phone, passwordHash });
    return publicShape(created.toObject());
  }
  const user = {
    id: randomUUID(),
    name,
    email: normalized,
    phone: phone ?? '',
    passwordHash,
    addresses: [],
    role: 'customer',
    adminRole: null,
    createdAt: new Date().toISOString()
  };
  memory.users.push(user);
  return publicShape(user);
}

/** Checks an admin password. Admin accounts use bcrypt hashes. */
export function verifyAdminPassword(plain, stored) {
  if (!stored || typeof stored !== 'string' || !stored.startsWith('$2')) return false;
  try {
    return bcrypt.compareSync(String(plain), stored);
  } catch {
    return false;
  }
}

/** Creates a staff/admin account. Used only by seed and the CLI script. */
export async function createAdmin({ name, email, password, adminRole, phone = '' }) {
  if (!isDatabaseConnected()) throw new Error('MongoDB is required to create admin accounts');
  if (!ADMIN_ROLE_KEYS.includes(adminRole)) {
    throw new Error(`adminRole must be one of ${ADMIN_ROLE_KEYS.join(', ')}`);
  }
  const normalized = normalizeEmail(email);
  const existing = await User.findOne({ email: normalized }).lean();
  const passwordHash = bcrypt.hashSync(String(password), 12);
  if (existing) {
    await User.updateOne(
      { _id: existing._id },
      { $set: { passwordHash, role: 'admin', adminRole, name: name || existing.name } }
    );
    return { id: String(existing._id), email: normalized, adminRole, updated: true };
  }
  const created = await User.create({
    name,
    email: normalized,
    phone,
    role: 'admin',
    adminRole,
    passwordHash
  });
  return { id: String(created._id), email: normalized, adminRole, updated: false };
}

/** Creates the owner account from env when no owner exists. Never overwrites an existing owner. */
export async function ensureOwner() {
  if (!isDatabaseConnected()) return { created: false, reason: 'no-database' };
  const existing = await User.findOne({ role: 'admin', adminRole: 'owner' }).lean();
  if (existing) return { created: false, email: existing.email };

  const email = normalizeEmail(process.env.OWNER_EMAIL || 'owner@bagwansabji.in');
  const password = process.env.OWNER_PASSWORD || 'Bagwan@2026';
  const name = process.env.OWNER_NAME || 'Shop Owner';
  const passwordHash = bcrypt.hashSync(password, 12);

  const byEmail = await User.findOne({ email }).lean();
  if (byEmail) {
    await User.updateOne(
      { _id: byEmail._id },
      { $set: { role: 'admin', adminRole: 'owner', passwordHash, name: name || byEmail.name } }
    );
    return { created: true, email, updated: true };
  }
  await User.create({ name, email, phone: '917610949115', role: 'admin', adminRole: 'owner', passwordHash });
  return { created: true, email, updated: false };
}

export async function listAdmins() {
  if (!isDatabaseConnected()) return [];
  const docs = await User.find({ role: 'admin' }).lean();
  return docs.map(publicShape);
}

export function toPublicUser(user) {
  return publicShape(user);
}

export async function updateProfile(id, patch) {
  const allowed = {
    name: typeof patch.name === 'string' ? patch.name.trim() : undefined,
    phone: typeof patch.phone === 'string' ? patch.phone.trim() : undefined
  };
  Object.keys(allowed).forEach(key => allowed[key] === undefined && delete allowed[key]);

  if (isDatabaseConnected()) {
    if (!mongoose.Types.ObjectId.isValid(String(id))) return null;
    const updated = await User.findByIdAndUpdate(id, { $set: allowed }, { new: true }).lean();
    return updated ? publicShape(updated) : null;
  }

  const user = memory.users.find(u => u.id === String(id));
  if (!user) return null;
  Object.assign(user, allowed);
  return publicShape(user);
}

export async function saveAddresses(id, addresses) {
  if (isDatabaseConnected()) {
    if (!mongoose.Types.ObjectId.isValid(String(id))) return null;
    const updated = await User.findByIdAndUpdate(id, { $set: { addresses } }, { new: true }).lean();
    return updated ? publicShape(updated) : null;
  }
  const user = memory.users.find(u => u.id === String(id));
  if (!user) return null;
  user.addresses = addresses;
  return publicShape(user);
}
