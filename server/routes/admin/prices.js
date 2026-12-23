import { Router } from 'express';
import { isDatabaseConnected } from '../../config/db.js';
import { PriceHistory } from '../../models/PriceHistory.js';
import {
  listAllProducts,
  getVegetable,
  applyPrice,
  listPriceHistory
} from '../../repositories/productRepo.js';
import { availableUnits, normalizeProduct, round2 } from '../../lib/quantity.js';
import { emitAdmin } from '../../realtime.js';

const router = Router();

const withMeta = product => {
  const p = normalizeProduct(product);
  return { ...p, availableUnits: availableUnits(p) };
};

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

function requireDatabase(res) {
  if (!isDatabaseConnected()) {
    res.status(503).json({ error: 'Scheduling and history need MongoDB. Start MongoDB and restart the API.' });
    return false;
  }
  return true;
}

async function createScheduledEntry({ product, newPrice, scheduledFor, admin, source }) {
  const doc = await PriceHistory.create({
    productId: product.id,
    productName: product.name,
    saleType: product.saleType,
    unit: product.unit,
    oldPrice: product.price,
    newPrice,
    changedBy: admin.id,
    changedByName: admin.name,
    changedByRole: admin.adminRole,
    source,
    status: 'scheduled',
    scheduledFor: new Date(scheduledFor),
    appliedAt: null
  });
  return doc.toObject();
}

/** GET /api/admin/prices — products, today's change summary, scheduled changes, history. */
router.get('/', async (_req, res, next) => {
  try {
    const [products, history] = await Promise.all([listAllProducts(), listPriceHistory({ limit: 300 })]);
    const todayStart = startOfToday();
    const today = history
      .filter(h => h.status === 'applied' && new Date(h.appliedAt || h.createdAt) >= todayStart)
      .sort((a, b) => new Date(b.appliedAt || b.createdAt) - new Date(a.appliedAt || a.createdAt));
    const scheduled = history
      .filter(h => h.status === 'scheduled')
      .sort((a, b) => new Date(a.scheduledFor) - new Date(b.scheduledFor));

    res.json({
      data: {
        products: products.map(withMeta),
        today,
        scheduled,
        history: history.slice(0, 150),
        summary: {
          date: todayStart.toISOString(),
          totalChanges: today.length,
          increased: today.filter(h => h.newPrice > h.oldPrice).length,
          decreased: today.filter(h => h.newPrice < h.oldPrice).length
        }
      }
    });
  } catch (error) {
    next(error);
  }
});

/** GET /api/admin/prices/history */
router.get('/history', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const data = await listPriceHistory({ productId: req.query.productId || undefined, limit });
    res.json({ data });
  } catch (error) {
    next(error);
  }
});

/** POST /api/admin/prices/bulk — percentage change on selected products / category / all. */
router.post('/bulk', async (req, res, next) => {
  try {
    const { ids, category, percent, scheduledFor } = req.body ?? {};
    const pct = Number(percent);
    if (!Number.isFinite(pct) || pct === 0) {
      return res.status(400).json({ error: 'Enter a non-zero percentage' });
    }
    if (pct < -90 || pct > 500) {
      return res.status(400).json({ error: 'Percentage must be between -90 and 500' });
    }
    const scheduled = scheduledFor && new Date(scheduledFor).getTime() > Date.now() + 30_000;
    if (scheduled && !requireDatabase(res)) return;

    let products = await listAllProducts();
    if (Array.isArray(ids) && ids.length > 0) {
      const set = new Set(ids);
      products = products.filter(p => set.has(p.id));
    } else if (category) {
      products = products.filter(p => p.category === category);
    }
    if (!products.length) return res.status(400).json({ error: 'No products selected' });

    const changes = [];
    for (const product of products) {
      const next = round2(product.price * (1 + pct / 100));
      if (!Number.isFinite(next) || next <= 0 || next === product.price) continue;
      if (scheduled) {
        const history = await createScheduledEntry({
          product,
          newPrice: next,
          scheduledFor,
          admin: req.admin,
          source: 'bulk'
        });
        changes.push({ productId: product.id, name: product.name, oldPrice: product.price, newPrice: next, history });
      } else {
        const result = await applyPrice(product.id, next, { admin: req.admin, source: 'bulk' });
        if (result) {
          changes.push({
            productId: product.id,
            name: product.name,
            oldPrice: result.history.oldPrice,
            newPrice: result.history.newPrice,
            history: result.history
          });
        }
      }
    }
    if (changes.length > 0) {
      emitAdmin(scheduled ? 'prices:scheduled' : 'prices:updated', { count: changes.length });
    }
    res.json({ data: { changes, count: changes.length, scheduled } });
  } catch (error) {
    next(error);
  }
});

/** Restore a price from a history record. */
router.post('/restore/:historyId', async (req, res, next) => {
  try {
    if (!requireDatabase(res)) return;
    const entry = await PriceHistory.findById(req.params.historyId).lean();
    if (!entry || entry.status !== 'applied') {
      return res.status(404).json({ error: 'History record not found' });
    }
    const product = await getVegetable(entry.productId, { includeDisabled: true });
    if (!product) return res.status(404).json({ error: 'Product no longer exists' });
    if (product.price === entry.oldPrice) {
      return res.status(400).json({ error: 'The price is already at that value' });
    }
    const result = await applyPrice(product.id, entry.oldPrice, { admin: req.admin, source: 'restore' });
    emitAdmin('prices:updated', { count: 1 });
    res.json({ data: { product: withMeta(result.product), history: result.history } });
  } catch (error) {
    next(error);
  }
});

/** Cancel a scheduled price change. */
router.post('/scheduled/:id/cancel', async (req, res, next) => {
  try {
    if (!requireDatabase(res)) return;
    const updated = await PriceHistory.findOneAndUpdate(
      { _id: req.params.id, status: 'scheduled' },
      { $set: { status: 'cancelled' } },
      { new: true }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Scheduled change not found' });
    res.json({ data: updated });
  } catch (error) {
    next(error);
  }
});

/** POST /api/admin/prices/:id — set a price now or schedule it for later. */
router.post('/:id', async (req, res, next) => {
  try {
    const { price, scheduledFor } = req.body ?? {};
    const newPrice = round2(Number(price));
    if (!Number.isFinite(newPrice) || newPrice <= 0) {
      return res.status(400).json({ error: 'Enter a price greater than zero' });
    }
    const product = await getVegetable(req.params.id, { includeDisabled: true });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    if (product.price === newPrice) {
      return res.status(400).json({ error: 'The new price is the same as the current price' });
    }

    const isScheduled = scheduledFor && new Date(scheduledFor).getTime() > Date.now() + 30_000;
    if (isScheduled) {
      if (!requireDatabase(res)) return;
      const history = await createScheduledEntry({
        product,
        newPrice,
        scheduledFor,
        admin: req.admin,
        source: 'scheduled'
      });
      emitAdmin('prices:scheduled', { productId: product.id });
      return res.status(201).json({ data: { product: withMeta(product), history, scheduled: true } });
    }

    const result = await applyPrice(product.id, newPrice, { admin: req.admin, source: 'manual' });
    emitAdmin('prices:updated', { productId: product.id, price: newPrice });
    res.json({ data: { product: withMeta(result.product), history: result.history, scheduled: false } });
  } catch (error) {
    next(error);
  }
});

export default router;
