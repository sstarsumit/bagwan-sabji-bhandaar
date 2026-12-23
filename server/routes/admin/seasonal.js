import { Router } from 'express';
import { listCollections, getCollection, updateCollection, SEASONS } from '../../repositories/seasonalRepo.js';
import { getVegetable } from '../../repositories/productRepo.js';

const router = Router();

const bad = message => Object.assign(new Error(message), { status: 400 });
const clean = (value, max) => String(value ?? '').trim().slice(0, max);

function parseDate(value, label) {
  if (value === null || value === '' || value === undefined) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw bad(`Enter a valid ${label}`);
  return date;
}

async function sanitizeSeasonalBody(body) {
  const out = {};
  if (body.title !== undefined) out.title = clean(body.title, 100);
  if (body.headline !== undefined) out.headline = clean(body.headline, 160);
  if (body.description !== undefined) out.description = clean(body.description, 800);
  if (body.bannerImage !== undefined) {
    const image = clean(body.bannerImage, 400);
    if (image && !/^(https?:\/\/|\/)/.test(image)) throw bad('Banner must be an uploaded file or a valid URL');
    out.bannerImage = image;
  }
  if (body.productIds !== undefined) {
    if (!Array.isArray(body.productIds)) throw bad('Products must be a list');
    const ids = [...new Set(body.productIds.map(id => String(id)))].slice(0, 60);
    for (const id of ids) {
      if (!(await getVegetable(id, { includeDisabled: true }))) throw bad(`Product "${id}" was not found`);
    }
    out.productIds = ids;
  }
  if (body.animationEnabled !== undefined) out.animationEnabled = Boolean(body.animationEnabled);
  if (body.discountPercent !== undefined) {
    const value = Number(body.discountPercent);
    if (!Number.isFinite(value) || value < 0 || value > 90) throw bad('Discount must be between 0 and 90 percent');
    out.discountPercent = Math.round(value * 100) / 100;
  }
  if (body.autoSchedule !== undefined) out.autoSchedule = Boolean(body.autoSchedule);
  if (body.startDate !== undefined) out.startDate = parseDate(body.startDate, 'start date');
  if (body.endDate !== undefined) out.endDate = parseDate(body.endDate, 'end date');
  if (body.active !== undefined) out.active = Boolean(body.active);
  if (body.published !== undefined) out.published = Boolean(body.published);
  return out;
}

/** GET /api/admin/seasonal — every seasonal collection, including drafts. */
router.get('/', async (_req, res, next) => {
  try {
    const data = await listCollections();
    res.json({ data, seasons: SEASONS });
  } catch (error) {
    next(error);
  }
});

/** PATCH /api/admin/seasonal/:season — update a collection. Setting active true unsets the others. */
router.patch('/:season', async (req, res, next) => {
  try {
    const season = String(req.params.season || '').toLowerCase();
    if (!SEASONS.includes(season)) return res.status(404).json({ error: 'Seasonal collection not found' });
    const existing = await getCollection(season);
    if (!existing) return res.status(404).json({ error: 'Seasonal collection not found' });

    const patch = await sanitizeSeasonalBody(req.body ?? {});
    const startDate = patch.startDate !== undefined ? patch.startDate : existing.startDate ? new Date(existing.startDate) : null;
    const endDate = patch.endDate !== undefined ? patch.endDate : existing.endDate ? new Date(existing.endDate) : null;
    if (startDate && endDate && endDate.getTime() < startDate.getTime()) {
      throw bad('End date must be after the start date');
    }
    const updated = await updateCollection(season, { ...patch, updatedBy: req.admin?.name || '' });
    res.json({ data: updated });
  } catch (error) {
    next(error);
  }
});

export default router;
