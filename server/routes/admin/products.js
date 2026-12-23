import { Router } from 'express';
import {
  listAllProducts,
  getVegetable,
  createProduct,
  updateProduct,
  deleteProduct,
  adjustStock,
  listInventoryTransactions
} from '../../repositories/productRepo.js';
import { requirePermission } from '../../middleware/auth.js';
import { availableUnits, normalizeProduct } from '../../lib/quantity.js';

const router = Router();

const withStock = product => {
  const p = normalizeProduct(product);
  return {
    ...p,
    availableUnits: availableUnits(p),
    lowStock: p.enabled !== false && availableUnits(p) <= p.lowStockThreshold
  };
};

const toNumber = (value, fallback) => {
  if (value === '' || value === null || value === undefined) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

/** Normalises an admin product form payload. */
function sanitizeProductBody(body, { partial = false } = {}) {
  const out = {};
  if (body.name !== undefined || !partial) {
    const name = String(body.name ?? '').trim();
    if (name.length < 2) throw Object.assign(new Error('Product name is required'), { status: 400 });
    out.name = name.slice(0, 80);
  }
  if (body.category !== undefined || !partial) {
    const category = String(body.category ?? '').trim();
    if (!category) throw Object.assign(new Error('Category is required'), { status: 400 });
    out.category = category.slice(0, 60);
  }
  if (body.saleType !== undefined || !partial) {
    out.saleType = body.saleType === 'piece' ? 'piece' : 'weight';
  }
  if (body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price <= 0) throw Object.assign(new Error('Enter a valid price'), { status: 400 });
    out.price = Math.round(price * 100) / 100;
  } else if (!partial) {
    throw Object.assign(new Error('Price is required'), { status: 400 });
  }
  if (body.costPrice !== undefined) {
    const cost = Number(body.costPrice);
    if (!Number.isFinite(cost) || cost < 0) throw Object.assign(new Error('Enter a valid cost price'), { status: 400 });
    out.costPrice = Math.round(cost * 100) / 100;
  }
  if (body.unit !== undefined) out.unit = String(body.unit || '').trim().slice(0, 16) || undefined;

  if (body.presets !== undefined) {
    const list = (Array.isArray(body.presets) ? body.presets : String(body.presets).split(','))
      .map(v => Math.round(Number(v)))
      .filter(n => Number.isFinite(n) && n > 0);
    if (!list.length) throw Object.assign(new Error('Add at least one quantity preset'), { status: 400 });
    out.presets = list.slice(0, 8);
  }
  if (body.minQty !== undefined) {
    const n = Math.round(Number(body.minQty));
    if (!Number.isFinite(n) || n < 1) throw Object.assign(new Error('Minimum quantity must be at least 1'), { status: 400 });
    out.minQty = n;
  }
  if (body.stepQty !== undefined) {
    const n = Math.round(Number(body.stepQty));
    if (!Number.isFinite(n) || n < 1) throw Object.assign(new Error('Increment must be at least 1'), { status: 400 });
    out.stepQty = n;
  }
  if (body.maxQty !== undefined) {
    if (body.maxQty === '' || body.maxQty === null || Number(body.maxQty) <= 0) out.maxQty = null;
    else out.maxQty = Math.round(Number(body.maxQty));
  }
  if (body.lowStockThreshold !== undefined) {
    const n = Math.round(Number(body.lowStockThreshold));
    if (!Number.isFinite(n) || n < 0) throw Object.assign(new Error('Enter a valid low-stock threshold'), { status: 400 });
    out.lowStockThreshold = n;
  }

  for (const key of ['stockKg', 'stockQty']) {
    if (body[key] !== undefined) {
      const n = Number(body[key]);
      if (!Number.isFinite(n) || n < 0) throw Object.assign(new Error('Stock cannot be negative'), { status: 400 });
      out[key] = n;
    }
  }

  for (const key of ['tagline', 'description', 'image', 'color', 'emoji', 'origin', 'freshness']) {
    if (body[key] !== undefined) out[key] = String(body[key]).slice(0, key === 'description' ? 400 : 160);
  }
  for (const key of ['enabled', 'inStock', 'seasonal', 'popular', 'freshlyArrived']) {
    if (body[key] !== undefined) out[key] = Boolean(body[key]);
  }

  if (out.saleType === 'piece') {
    if (!partial || body.unit !== undefined) out.unit = ['piece', 'bunch'].includes(body.unit) ? body.unit : 'piece';
    if (!partial) {
      out.stockKg = 0;
      if (out.stockQty === undefined) out.stockQty = Math.max(0, toNumber(body.stockQty, 0));
    }
  } else if (out.saleType === 'weight') {
    if (!partial || body.unit !== undefined) out.unit = 'kg';
    if (!partial) {
      out.stockQty = 0;
      if (out.stockKg === undefined) out.stockKg = Math.max(0, toNumber(body.stockKg, 0));
    }
  }
  return out;
}

router.get('/', requirePermission('products'), async (_req, res, next) => {
  try {
    const products = await listAllProducts();
    res.json({ data: products.map(withStock) });
  } catch (error) {
    next(error);
  }
});

router.get('/inventory/transactions', requirePermission('inventory'), async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const data = await listInventoryTransactions({ productId: req.query.productId || undefined, limit });
    res.json({ data });
  } catch (error) {
    next(error);
  }
});

router.post('/', requirePermission('products'), async (req, res, next) => {
  try {
    const body = sanitizeProductBody(req.body ?? {});
    const product = await createProduct(body);
    res.status(201).json({ data: withStock(product) });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', requirePermission('products'), async (req, res, next) => {
  try {
    const body = sanitizeProductBody(req.body ?? {}, { partial: true });
    const product = await updateProduct(req.params.id, body, req.admin);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json({ data: withStock(product) });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', requirePermission('products'), async (req, res, next) => {
  try {
    const removed = await deleteProduct(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Product not found' });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

/** Stock change. delta / absolute are in internal units (grams or pieces). */
router.post('/:id/stock', requirePermission('inventory'), async (req, res, next) => {
  try {
    const { delta, absolute, reason } = req.body ?? {};
    const product = await getVegetable(req.params.id, { includeDisabled: true });
    if (!product) return res.status(404).json({ error: 'Product not found' });

    if (delta === undefined && absolute === undefined) {
      return res.status(400).json({ error: 'Send delta or absolute stock' });
    }
    if (delta !== undefined) {
      const n = Number(delta);
      if (!Number.isFinite(n) || !Number.isInteger(n)) {
        return res.status(400).json({ error: 'Stock change must be a whole number' });
      }
    }
    const updated = await adjustStock(req.params.id, {
      delta,
      absolute,
      reason: String(reason || 'Manual stock adjustment').slice(0, 160),
      admin: req.admin
    });
    if (!updated) return res.status(404).json({ error: 'Product not found' });
    res.json({ data: withStock(updated) });
  } catch (error) {
    next(error);
  }
});

router.get('/:id/history', requirePermission('inventory'), async (req, res, next) => {
  try {
    const data = await listInventoryTransactions({ productId: req.params.id, limit: 100 });
    res.json({ data });
  } catch (error) {
    next(error);
  }
});

export default router;
