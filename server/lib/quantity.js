/**
 * Quantity rules shared by the catalog, order pricing and admin validation.
 *
 * Internal units:
 *   weight products -> integer grams
 *   piece products  -> integer pieces (or bunches)
 *
 * Canonical price:
 *   weight -> price per kg
 *   piece  -> price per piece / bunch
 */

export const DEFAULT_WEIGHT = {
  saleType: 'weight',
  unit: 'kg',
  presets: [250, 500, 750, 1000],
  minQty: 250,
  stepQty: 250,
  maxQty: null
};

export const DEFAULT_PIECE = {
  saleType: 'piece',
  unit: 'piece',
  presets: [1, 2, 3, 5],
  minQty: 1,
  stepQty: 1,
  maxQty: null
};

export const round2 = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

/** Fills missing quantity fields so old documents and partial payloads stay valid. */
export function normalizeProduct(doc) {
  if (!doc) return doc;
  const p = { ...doc };
  const saleType = p.saleType === 'piece' ? 'piece' : 'weight';
  const defaults = saleType === 'piece' ? DEFAULT_PIECE : DEFAULT_WEIGHT;

  p.saleType = saleType;
  p.unit = String(p.unit || defaults.unit);

  const presets = Array.isArray(p.presets)
    ? p.presets.map(Number).filter(n => Number.isFinite(n) && n > 0).map(n => Math.round(n))
    : [];
  p.presets = presets.length ? presets : [...defaults.presets];

  p.minQty = Number(p.minQty) > 0 ? Math.round(Number(p.minQty)) : defaults.minQty;
  p.stepQty = Number(p.stepQty) > 0 ? Math.round(Number(p.stepQty)) : defaults.stepQty;
  p.maxQty = Number(p.maxQty) > 0 ? Math.round(Number(p.maxQty)) : null;

  p.stockKg = Number(p.stockKg) || 0;
  p.stockQty = Number(p.stockQty) || 0;
  p.costPrice = Number(p.costPrice) || 0;
  p.description = p.description || p.tagline || '';
  p.nutrition = p.nutrition || null;
  p.benefits = Array.isArray(p.benefits) ? p.benefits : [];
  p.freshlyArrived = Boolean(p.freshlyArrived);
  p.enabled = p.enabled !== false;
  p.lowStockThreshold =
    Number(p.lowStockThreshold) > 0
      ? Math.round(Number(p.lowStockThreshold))
      : saleType === 'piece'
        ? 5
        : 2000;
  return p;
}

/** Stock in internal units (grams or pieces). */
export function availableUnits(product) {
  const p = normalizeProduct(product);
  return p.saleType === 'piece' ? Math.max(0, Math.round(p.stockQty)) : Math.max(0, Math.round(p.stockKg * 1000));
}

/** Line price in rupees for a quantity in internal units. */
export function lineTotal(product, quantity) {
  const p = normalizeProduct(product);
  const qty = Number(quantity) || 0;
  const price = Number(p.price) || 0;
  if (p.saleType === 'piece') return round2(price * qty);
  return round2((price * qty) / 1000);
}

/** Price of one base unit for cost calculations: per kg (weight) or per piece. */
export function unitCost(product) {
  const p = normalizeProduct(product);
  const cost = Number(p.costPrice) || 0;
  return p.saleType === 'piece' ? cost : cost;
}

export function formatQty(product, quantity) {
  const p = normalizeProduct(product);
  const qty = Math.max(0, Math.round(Number(quantity) || 0));
  if (p.saleType === 'piece') {
    if (p.unit === 'bunch') return `${qty} ${qty === 1 ? 'bunch' : 'bunches'}`;
    return `${qty} ${qty === 1 ? 'piece' : 'pieces'}`;
  }
  if (qty < 1000) return `${qty} g`;
  const kg = qty / 1000;
  return `${Number.isInteger(kg) ? kg : kg.toFixed(2).replace(/0$/, '')} kg`;
}

export function formatUnitPrice(product) {
  const p = normalizeProduct(product);
  if (p.saleType === 'piece') return `₹${p.price}/${p.unit === 'bunch' ? 'bunch' : 'piece'}`;
  return `₹${p.price}/kg`;
}

/**
 * Validates a quantity in internal units against the product configuration.
 * Returns { ok, value, error }.
 */
export function validateQuantity(product, rawQuantity) {
  const p = normalizeProduct(product);
  const qty = Number(rawQuantity);
  if (!Number.isFinite(qty) || !Number.isInteger(qty)) {
    return { ok: false, value: 0, error: 'Enter a whole number' };
  }
  if (qty <= 0) return { ok: false, value: 0, error: 'Quantity must be more than zero' };

  const available = availableUnits(p);
  if (!p.enabled || !p.inStock) return { ok: false, value: 0, error: `${p.name} is not available today` };
  if (available <= 0) return { ok: false, value: 0, error: `${p.name} is out of stock` };
  if (qty < p.minQty) {
    return { ok: false, value: qty, error: `Minimum is ${formatQty(p, p.minQty)}` };
  }
  if (p.maxQty && qty > p.maxQty) {
    return { ok: false, value: qty, error: `Maximum is ${formatQty(p, p.maxQty)} per order` };
  }
  if (qty > available) {
    return { ok: false, value: qty, error: `Only ${formatQty(p, available)} left` };
  }
  return { ok: true, value: qty, error: '' };
}
