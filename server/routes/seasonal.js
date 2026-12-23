import { Router } from 'express';
import { listCollections, resolveActiveCollection } from '../repositories/seasonalRepo.js';
import { getVegetable } from '../repositories/productRepo.js';
import { availableUnits, normalizeProduct } from '../lib/quantity.js';

const router = Router();

/** Resolves saved product ids to live catalog products (current price and stock). */
async function resolveProducts(ids = []) {
  const seen = new Set();
  const products = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const raw = await getVegetable(id);
    if (!raw) continue;
    const product = normalizeProduct(raw);
    const units = availableUnits(product);
    if (product.enabled === false || units <= 0 || product.inStock === false) continue;
    products.push({ ...product, availableUnits: units, available: true });
  }
  return products;
}

async function withProducts(collection) {
  if (!collection) return null;
  return { ...collection, products: await resolveProducts(collection.productIds) };
}

/** GET /api/seasonal/active — the collection to show on the homepage right now. */
router.get('/active', async (_req, res, next) => {
  try {
    const collection = await resolveActiveCollection();
    res.json({ data: await withProducts(collection) });
  } catch (error) {
    next(error);
  }
});

/** GET /api/seasonal — all published seasonal collections (for browsing). */
router.get('/', async (_req, res, next) => {
  try {
    const collections = (await listCollections()).filter(c => c.published);
    const data = [];
    for (const collection of collections) data.push(await withProducts(collection));
    res.json({ data });
  } catch (error) {
    next(error);
  }
});

export { withProducts as withSeasonalProducts };
export default router;
