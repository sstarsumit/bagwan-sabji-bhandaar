import { isDatabaseConnected } from '../config/db.js';
import { SeasonalCollection } from '../models/SeasonalCollection.js';
import { SEASONS } from '../models/Recipe.js';
import { SEASONAL_COLLECTIONS } from '../data/content.js';

const cloneDefaults = () =>
  SEASONAL_COLLECTIONS.map(item => ({
    ...item,
    productIds: [...item.productIds],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }));

const memory = { collections: cloneDefaults() };

export { SEASONS };

export function normalizeCollection(doc) {
  if (!doc) return null;
  const c = { ...doc };
  delete c._id;
  delete c.__v;
  c.season = String(c.season || '').toLowerCase();
  c.title = c.title || '';
  c.headline = c.headline || '';
  c.description = c.description || '';
  c.bannerImage = c.bannerImage || '';
  c.productIds = Array.isArray(c.productIds) ? c.productIds.map(String) : [];
  c.animationEnabled = c.animationEnabled !== false;
  c.discountPercent = Math.max(0, Math.min(90, Number(c.discountPercent) || 0));
  c.autoSchedule = Boolean(c.autoSchedule);
  c.startDate = c.startDate ? new Date(c.startDate) : null;
  c.endDate = c.endDate ? new Date(c.endDate) : null;
  c.active = Boolean(c.active);
  c.published = Boolean(c.published);
  return c;
}

export function serializeCollection(collection) {
  if (!collection) return null;
  return {
    ...collection,
    startDate: collection.startDate ? new Date(collection.startDate).toISOString() : null,
    endDate: collection.endDate ? new Date(collection.endDate).toISOString() : null
  };
}

/** Live = published + selected active + inside its date window (when automatic scheduling is on). */
export function isLive(collection, now = new Date()) {
  if (!collection || !collection.published || !collection.active) return false;
  if (!collection.autoSchedule) return true;
  const time = now.getTime();
  if (collection.startDate && time < new Date(collection.startDate).getTime()) return false;
  if (collection.endDate && time > new Date(collection.endDate).getTime()) return false;
  return true;
}

async function allCollections() {
  if (isDatabaseConnected()) {
    const docs = await SeasonalCollection.find().lean();
    const bySeason = new Map(docs.map(doc => [doc.season, normalizeCollection(doc)]));
    for (const item of SEASONAL_COLLECTIONS) {
      if (!bySeason.has(item.season)) {
        const created = await SeasonalCollection.create({ ...item, season: item.season });
        bySeason.set(item.season, normalizeCollection(created.toObject()));
      }
    }
    return SEASONS.map(season => bySeason.get(season)).filter(Boolean);
  }
  return SEASONS.map(season => normalizeCollection(memory.collections.find(c => c.season === season))).filter(Boolean);
}

export async function listCollections() {
  const items = await allCollections();
  return items.map(serializeCollection);
}

export async function getCollection(season) {
  const collections = await allCollections();
  return serializeCollection(collections.find(c => c.season === String(season || '').toLowerCase()) || null);
}

/** The collection the customer homepage should show right now. */
export async function resolveActiveCollection(now = new Date()) {
  const collections = await allCollections();
  const live = collections
    .map(serializeCollection)
    .filter(c => isLive(c, now))
    .sort((a, b) => SEASONS.indexOf(a.season) - SEASONS.indexOf(b.season));
  return live[0] ?? null;
}

export async function updateCollection(season, patch) {
  const key = String(season || '').toLowerCase();
  if (!SEASONS.includes(key)) throw Object.assign(new Error('Unknown season'), { status: 400 });

  const current = await getCollection(key);
  if (!current) throw Object.assign(new Error('Seasonal collection not found'), { status: 404 });
  const next = normalizeCollection({ ...current, ...patch, season: key });
  next.updatedAt = new Date();

  if (isDatabaseConnected()) {
    if (next.active) {
      await SeasonalCollection.updateMany({ season: { $ne: key } }, { $set: { active: false } });
    }
    const { season: _season, ...update } = next;
    void _season;
    const updated = await SeasonalCollection.findOneAndUpdate(
      { season: key },
      { $set: update },
      { new: true, upsert: true }
    ).lean();
    return serializeCollection(normalizeCollection(updated));
  }

  if (next.active) {
    memory.collections = memory.collections.map(c => (c.season === key ? c : { ...c, active: false }));
  }
  const index = memory.collections.findIndex(c => c.season === key);
  if (index === -1) memory.collections.push(next);
  else memory.collections[index] = next;
  return serializeCollection(next);
}

export async function ensureSeasonalCollections() {
  if (!isDatabaseConnected()) return;
  const count = await SeasonalCollection.countDocuments();
  if (count > 0) return;
  await SeasonalCollection.insertMany(SEASONAL_COLLECTIONS);
}
