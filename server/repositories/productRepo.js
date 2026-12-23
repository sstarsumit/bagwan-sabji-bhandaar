import { isDatabaseConnected } from '../config/db.js';
import { Product } from '../models/Vegetable.js';
import { InventoryTransaction } from '../models/InventoryTransaction.js';
import { PriceHistory } from '../models/PriceHistory.js';
import { VEGETABLES, CATEGORIES, BEST_SELLING, SEASONAL, BASKETS } from '../data/catalog.js';
import { normalizeProduct, availableUnits, formatQty, round2 } from '../lib/quantity.js';

/** In-memory fallback store, used when MongoDB is unavailable. */
const memory = {
  products: VEGETABLES.map(item => normalizeProduct({ ...item })),
  inventory: [],
  prices: []
};

export function storeMode() {
  return isDatabaseConnected() ? 'mongodb' : 'memory';
}

const clone = doc => normalizeProduct({ ...doc });

/* ---------------------------------------------------------------- */
/*  Customer catalog                                                 */
/* ---------------------------------------------------------------- */

export async function listVegetables({ category, search, seasonal, popular, freshlyArrived } = {}) {
  if (isDatabaseConnected()) {
    const query = { enabled: { $ne: false } };
    if (category) query.category = category;
    if (seasonal) query.seasonal = true;
    if (popular) query.popular = true;
    if (freshlyArrived) query.freshlyArrived = true;
    if (search) query.name = { $regex: String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    const docs = await Product.find(query).sort({ popular: -1, freshlyArrived: -1, name: 1 }).lean();
    return docs.map(clone);
  }

  let items = memory.products.filter(v => v.enabled !== false);
  if (category) items = items.filter(v => v.category === category);
  if (seasonal) items = items.filter(v => v.seasonal);
  if (popular) items = items.filter(v => v.popular);
  if (freshlyArrived) items = items.filter(v => v.freshlyArrived);
  if (search) {
    const q = String(search).toLowerCase();
    items = items.filter(v => v.name.toLowerCase().includes(q));
  }
  return items.map(clone);
}

export async function getVegetable(id, { includeDisabled = false } = {}) {
  if (isDatabaseConnected()) {
    const doc = await Product.findOne({ id }).lean();
    if (!doc) return null;
    if (!includeDisabled && doc.enabled === false) return null;
    return clone(doc);
  }
  const item = memory.products.find(v => v.id === id);
  if (!item) return null;
  if (!includeDisabled && item.enabled === false) return null;
  return clone(item);
}

/* ---------------------------------------------------------------- */
/*  Admin product CRUD                                               */
/* ---------------------------------------------------------------- */

const EDITABLE_FIELDS = [
  'name', 'emoji', 'image', 'color', 'tagline', 'description', 'price', 'costPrice',
  'saleType', 'unit', 'presets', 'minQty', 'stepQty', 'maxQty', 'category', 'weightKg',
  'origin', 'freshness', 'stockKg', 'stockQty', 'lowStockThreshold', 'inStock', 'enabled',
  'seasonal', 'popular', 'freshlyArrived', 'rating', 'reviews'
];

function pickEditable(patch = {}) {
  const out = {};
  for (const key of EDITABLE_FIELDS) {
    if (patch[key] !== undefined) out[key] = patch[key];
  }
  return out;
}

export function slugify(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export async function listAllProducts() {
  if (isDatabaseConnected()) {
    const docs = await Product.find().sort({ category: 1, name: 1 }).lean();
    return docs.map(clone);
  }
  return memory.products.map(clone);
}

export async function createProduct(input) {
  if (!input?.name) throw Object.assign(new Error('Product name is required'), { status: 400 });
  if (!input?.category) throw Object.assign(new Error('Category is required'), { status: 400 });

  let id = slugify(input.id || input.name);
  if (!id) id = `item-${Date.now().toString(36)}`;
  const safe = normalizeProduct({ ...input, id });
  if (safe.price == null || !Number.isFinite(Number(safe.price)) || Number(safe.price) < 0) {
    throw Object.assign(new Error('Enter a valid price'), { status: 400 });
  }
  safe.price = round2(Number(safe.price));
  safe.costPrice = round2(Number(safe.costPrice) || 0);

  if (isDatabaseConnected()) {
    const existing = await Product.findOne({ id }).lean();
    if (existing) throw Object.assign(new Error(`A product with id "${id}" already exists`), { status: 409 });
    const created = await Product.create(safe);
    const product = clone(created.toObject());
    await recordInventory({
      productId: product.id, productName: product.name, saleType: product.saleType, unit: product.unit,
      type: 'create', delta: availableUnits(product), before: 0, after: availableUnits(product),
      reason: 'Product created'
    });
    return product;
  }
  if (memory.products.some(p => p.id === id)) {
    throw Object.assign(new Error(`A product with id "${id}" already exists`), { status: 409 });
  }
  const product = normalizeProduct({ ...safe, createdAt: new Date().toISOString() });
  memory.products.push(product);
  return clone(product);
}

export async function updateProduct(id, patch, admin = {}) {
  const clean = pickEditable(patch);
  if (clean.price !== undefined) clean.price = round2(Number(clean.price));
  if (clean.costPrice !== undefined) clean.costPrice = round2(Number(clean.costPrice) || 0);
  if (clean.presets !== undefined) {
    clean.presets = (Array.isArray(clean.presets) ? clean.presets : String(clean.presets).split(','))
      .map(Number).filter(n => Number.isFinite(n) && n > 0).map(Math.round);
  }
  if (clean.maxQty === '' || clean.maxQty === 0 || clean.maxQty === null) clean.maxQty = null;
  if (clean.name !== undefined) clean.name = String(clean.name).trim();

  const current = await getVegetable(id, { includeDisabled: true });
  if (!current) return null;

  // Preserve price change history when price is edited through product editing.
  let priceChange = null;
  if (clean.price !== undefined && clean.price !== current.price) {
    priceChange = { oldPrice: current.price, newPrice: clean.price };
  }

  if (isDatabaseConnected()) {
    const updated = await Product.findOneAndUpdate({ id }, { $set: clean }, { new: true, runValidators: true }).lean();
    if (!updated) return null;
    const product = clone(updated);
    if (product.inStock !== (availableUnits(product) > 0)) {
      await Product.updateOne({ id }, { $set: { inStock: availableUnits(product) > 0 } });
      product.inStock = availableUnits(product) > 0;
    }
    if (priceChange) {
      await PriceHistory.create({
        productId: product.id, productName: product.name, saleType: product.saleType, unit: product.unit,
        oldPrice: priceChange.oldPrice, newPrice: priceChange.newPrice,
        changedBy: admin.id ?? '', changedByName: admin.name ?? '', changedByRole: admin.adminRole ?? '',
        source: 'manual', status: 'applied', appliedAt: new Date()
      });
    }
    return product;
  }

  const item = memory.products.find(p => p.id === id);
  if (!item) return null;
  Object.assign(item, clean);
  if (priceChange) {
    memory.prices.unshift({
      productId: item.id, productName: item.name, saleType: item.saleType, unit: item.unit,
      oldPrice: priceChange.oldPrice, newPrice: priceChange.newPrice,
      changedBy: admin.id ?? '', changedByName: admin.name ?? '', changedByRole: admin.adminRole ?? '',
      source: 'manual', status: 'applied', appliedAt: new Date().toISOString(),
      createdAt: new Date().toISOString()
    });
  }
  return clone(item);
}

export async function deleteProduct(id) {
  if (isDatabaseConnected()) {
    const result = await Product.deleteOne({ id });
    return result.deletedCount > 0;
  }
  const index = memory.products.findIndex(p => p.id === id);
  if (index === -1) return false;
  memory.products.splice(index, 1);
  return true;
}

/* ---------------------------------------------------------------- */
/*  Stock                                                            */
/* ---------------------------------------------------------------- */

export async function recordInventory(tx) {
  const doc = { ...tx, createdAt: new Date() };
  if (isDatabaseConnected()) {
    try {
      return await InventoryTransaction.create(doc);
    } catch (error) {
      console.error('[inventory] failed to log', error.message);
      return null;
    }
  }
  const entry = { ...doc, _id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` };
  memory.inventory.unshift(entry);
  memory.inventory = memory.inventory.slice(0, 500);
  return entry;
}

async function saveStock(product, nextUnits) {
  const units = Math.max(0, Math.round(nextUnits));
  const next = {
    stockKg: product.saleType === 'piece' ? product.stockKg : Number((units / 1000).toFixed(3)),
    stockQty: product.saleType === 'piece' ? units : product.stockQty,
    inStock: units > 0
  };
  if (isDatabaseConnected()) {
    const updated = await Product.findOneAndUpdate({ id: product.id }, { $set: next }, { new: true }).lean();
    return updated ? clone(updated) : null;
  }
  const item = memory.products.find(p => p.id === product.id);
  if (!item) return null;
  Object.assign(item, next);
  return clone(item);
}

/** Manual stock adjustment. delta and absolute are in internal units. */
export async function adjustStock(id, { delta = 0, absolute, reason = 'Manual adjustment', admin = {}, type = 'adjust' }) {
  const product = await getVegetable(id, { includeDisabled: true });
  if (!product) return null;

  const before = availableUnits(product);
  let next = before + Math.round(Number(delta) || 0);
  if (absolute !== undefined && absolute !== null && absolute !== '') {
    next = Math.round(Number(absolute));
  }
  if (!Number.isFinite(next)) throw Object.assign(new Error('Enter a valid stock value'), { status: 400 });
  next = Math.max(0, next);

  const updated = await saveStock(product, next);
  if (!updated) return null;
  await recordInventory({
    productId: product.id, productName: product.name, saleType: product.saleType, unit: product.unit,
    type: next >= before ? (type === 'adjust' ? 'restock' : type) : type,
    delta: next - before, before, after: next, reason,
    adminId: admin.id ?? '', adminName: admin.name ?? ''
  });
  return updated;
}

export async function listInventoryTransactions({ productId, limit = 100 } = {}) {
  if (isDatabaseConnected()) {
    const query = productId ? { productId } : {};
    return InventoryTransaction.find(query).sort({ createdAt: -1 }).limit(limit).lean();
  }
  const list = productId ? memory.inventory.filter(t => t.productId === productId) : memory.inventory;
  return list.slice(0, limit);
}

/**
 * Atomically takes stock for an order line. Returns the updated product, or null
 * when stock is not enough. Never lets stock go below zero.
 */
export async function consumeStock(id, quantity) {
  const qty = Math.round(Number(quantity));
  if (!Number.isFinite(qty) || qty <= 0) return null;

  if (isDatabaseConnected()) {
    const product = await Product.findOne({ id }).lean();
    if (!product || product.enabled === false) return null;
    const normalized = clone(product);
    const isPiece = normalized.saleType === 'piece';
    const filter = isPiece
      ? { id, enabled: { $ne: false }, $expr: { $gte: ['$stockQty', qty] } }
      : {
          id,
          enabled: { $ne: false },
          $expr: { $gte: [{ $round: [{ $multiply: ['$stockKg', 1000] }, 0] }, qty] }
        };
    const inc = isPiece ? { stockQty: -qty } : { stockKg: -(qty / 1000) };
    const updated = await Product.findOneAndUpdate(filter, { $inc: inc }, { new: true }).lean();
    if (!updated) return null;
    const next = clone(updated);
    if (availableUnits(next) <= 0 && next.inStock) {
      await Product.updateOne({ id }, { $set: { inStock: false } });
      next.inStock = false;
    }
    return next;
  }

  const item = memory.products.find(p => p.id === id);
  if (!item || item.enabled === false) return null;
  if (availableUnits(item) < qty) return null;
  const next = availableUnits(item) - qty;
  if (item.saleType === 'piece') item.stockQty = next;
  else item.stockKg = Number((next / 1000).toFixed(3));
  item.inStock = next > 0;
  return clone(item);
}

/** Returns stock taken by an order (cancellation or rejection). */
export async function restoreStock(id, quantity, meta = {}) {
  const qty = Math.round(Number(quantity));
  if (!Number.isFinite(qty) || qty <= 0) return null;
  const product = await getVegetable(id, { includeDisabled: true });
  if (!product) return null;
  const before = availableUnits(product);
  const updated = await adjustStock(id, {
    absolute: before + qty,
    reason: meta.reason || 'Order cancelled',
    type: meta.type || 'cancel',
    admin: meta.admin || {}
  });
  return updated;
}

/* ---------------------------------------------------------------- */
/*  Prices                                                           */
/* ---------------------------------------------------------------- */

export async function applyPrice(id, newPrice, meta = {}) {
  const product = await getVegetable(id, { includeDisabled: true });
  if (!product) return null;
  const price = round2(Number(newPrice));
  if (!Number.isFinite(price) || price < 0) throw Object.assign(new Error('Enter a valid price'), { status: 400 });
  const oldPrice = product.price;

  if (isDatabaseConnected()) {
    await Product.updateOne({ id }, { $set: { price } });
  } else {
    const item = memory.products.find(p => p.id === id);
    if (item) item.price = price;
  }
  product.price = price;

  const history = {
    productId: product.id,
    productName: product.name,
    saleType: product.saleType,
    unit: product.unit,
    oldPrice,
    newPrice: price,
    changedBy: meta.admin?.id ?? '',
    changedByName: meta.admin?.name ?? '',
    changedByRole: meta.admin?.adminRole ?? '',
    source: meta.source || 'manual',
    scheduledFor: meta.scheduledFor ?? null,
    status: meta.status || 'applied',
    appliedAt: meta.status === 'scheduled' ? null : new Date()
  };

  if (isDatabaseConnected()) {
    const doc = await PriceHistory.create(history);
    return { product, history: doc.toObject() };
  }
  const doc = { ...history, _id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, createdAt: new Date().toISOString() };
  memory.prices.unshift(doc);
  return { product, history: doc };
}

export async function listPriceHistory({ productId, limit = 100 } = {}) {
  if (isDatabaseConnected()) {
    const query = productId ? { productId } : {};
    return PriceHistory.find(query).sort({ createdAt: -1 }).limit(limit).lean();
  }
  const list = productId ? memory.prices.filter(p => p.productId === productId) : memory.prices;
  return list.slice(0, limit);
}

/* ---------------------------------------------------------------- */
/*  Merchandising                                                    */
/* ---------------------------------------------------------------- */

export async function listCategories() {
  const products = await listVegetables();
  return CATEGORIES.map(category => ({
    ...category,
    count: products.filter(v => v.category === category.name).length
  }));
}

export function listBaskets() {
  return BASKETS;
}

export function merchandising() {
  return { bestSelling: BEST_SELLING, seasonal: SEASONAL };
}

export { formatQty };
