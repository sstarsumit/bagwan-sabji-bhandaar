import { isDatabaseConnected } from '../config/db.js';
import { ShopSettings } from '../models/ShopSettings.js';

export const DEFAULT_SETTINGS = {
  shopName: 'Bagwan Sabji Bhandaar',
  logo: '/brand/logo.webp',
  phone: '+917610949115',
  whatsappNumber: '917610949115',
  address: 'A-95, Shop No. 5, Vijay Nagar, Kartarpur, Gopal Pura Mode, Jaipur, Rajasthan 302006',
  city: 'Jaipur',
  openingHours: 'Mon–Sat, 7:00 am – 8:00 pm',
  publicUrl: '',
  shopLat: null,
  shopLng: null,
  deliveryRadiusKm: 2,
  freeDeliveryWithinKm: 2,
  deliveryFee: 29,
  minOrderValue: 50,
  freeDeliveryAbove: 50,
  paymentOptions: ['cod'],
  upiId: '',
  notificationPrefs: { sound: true, ownerWhatsapp: true, customerWhatsapp: true }
};

let memorySettings = { ...DEFAULT_SETTINGS, notificationPrefs: { ...DEFAULT_SETTINGS.notificationPrefs } };

export function mergeSettings(raw) {
  const base = raw ?? {};
  return {
    ...DEFAULT_SETTINGS,
    ...base,
    key: 'shop',
    notificationPrefs: { ...DEFAULT_SETTINGS.notificationPrefs, ...(base.notificationPrefs ?? {}) }
  };
}

export async function getSettings() {
  if (isDatabaseConnected()) {
    const doc = await ShopSettings.findOne({ key: 'shop' }).lean();
    if (!doc) {
      const created = await ShopSettings.create({ key: 'shop' });
      return mergeSettings(created.toObject());
    }
    return mergeSettings(doc);
  }
  return mergeSettings(memorySettings);
}

export async function updateSettings(patch = {}) {
  const current = await getSettings();
  const allowed = [
    'shopName', 'logo', 'phone', 'whatsappNumber', 'address', 'city', 'openingHours', 'publicUrl',
    'shopLat', 'shopLng', 'deliveryRadiusKm', 'freeDeliveryWithinKm', 'deliveryFee', 'minOrderValue', 'freeDeliveryAbove',
    'paymentOptions', 'upiId'
  ];
  const next = {};
  for (const key of allowed) {
    if (patch[key] !== undefined) next[key] = patch[key];
  }
  if (patch.notificationPrefs !== undefined) {
    next.notificationPrefs = { ...current.notificationPrefs, ...patch.notificationPrefs };
  }

  // Sanitise numeric settings
  for (const key of ['deliveryRadiusKm', 'freeDeliveryWithinKm', 'deliveryFee', 'minOrderValue', 'freeDeliveryAbove']) {
    if (next[key] !== undefined) {
      const num = Number(next[key]);
      if (!Number.isFinite(num) || num < 0) throw Object.assign(new Error(`Invalid value for ${key}`), { status: 400 });
      next[key] = num;
    }
  }
  // Shop location: empty clears it (distance check off).
  for (const key of ['shopLat', 'shopLng']) {
    if (patch[key] !== undefined) {
      if (patch[key] === null || patch[key] === '') {
        next[key] = null;
      } else {
        const num = Number(patch[key]);
        if (!Number.isFinite(num)) {
          throw Object.assign(new Error(`Invalid value for ${key}`), { status: 400 });
        }
        next[key] = num;
      }
    }
  }
  if (next.shopLat !== undefined && next.shopLat !== null && Math.abs(next.shopLat) > 90) {
    throw Object.assign(new Error('Shop latitude must be between -90 and 90'), { status: 400 });
  }
  if (next.shopLng !== undefined && next.shopLng !== null && Math.abs(next.shopLng) > 180) {
    throw Object.assign(new Error('Shop longitude must be between -180 and 180'), { status: 400 });
  }
  if (next.paymentOptions !== undefined) {
    if (!Array.isArray(next.paymentOptions)) {
      throw Object.assign(new Error('paymentOptions must be an array'), { status: 400 });
    }
    next.paymentOptions = next.paymentOptions.filter(option => ['cod', 'upi'].includes(option));
  }
  if (next.freeDeliveryWithinKm !== undefined && next.deliveryRadiusKm !== undefined) {
    if (Number(next.freeDeliveryWithinKm) > Number(next.deliveryRadiusKm)) {
      throw Object.assign(new Error('Free delivery radius cannot be larger than the delivery radius'), { status: 400 });
    }
  }
  if (next.phone !== undefined) next.phone = String(next.phone).slice(0, 20);
  if (next.whatsappNumber !== undefined) next.whatsappNumber = String(next.whatsappNumber).replace(/\D/g, '').slice(0, 15);
  if (next.shopName !== undefined) next.shopName = String(next.shopName).trim().slice(0, 80) || DEFAULT_SETTINGS.shopName;

  if (isDatabaseConnected()) {
    const updated = await ShopSettings.findOneAndUpdate(
      { key: 'shop' },
      { $set: next },
      { new: true, upsert: true }
    ).lean();
    return mergeSettings(updated);
  }
  memorySettings = mergeSettings({ ...memorySettings, ...next });
  return memorySettings;
}
