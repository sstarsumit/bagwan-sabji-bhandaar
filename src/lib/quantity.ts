/**
 * Quantity + price helpers for the storefront.
 * Internal units are integer grams (weight) or integer pieces (piece).
 * Mirrors server/lib/quantity.js so the client and server agree.
 */
import type { Product, SaleType } from '../data/veggies';

export interface QtyRules {
  saleType: SaleType;
  unit: string;
  presets: number[];
  minQty: number;
  stepQty: number;
  maxQty: number | null;
}

const WEIGHT_DEFAULTS = { unit: 'kg', presets: [250, 500, 750, 1000], minQty: 250, stepQty: 250, maxQty: null };
const PIECE_DEFAULTS = { unit: 'piece', presets: [1, 2, 3, 5], minQty: 1, stepQty: 1, maxQty: null };

export const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/** Fills quantity fields when an API response predates the quantity config. */
export function withQuantityDefaults(product: Partial<Product>): Product {
  const saleType: SaleType = product.saleType === 'piece' ? 'piece' : 'weight';
  const defaults = saleType === 'piece' ? PIECE_DEFAULTS : WEIGHT_DEFAULTS;
  const presets = Array.isArray(product.presets)
    ? product.presets.map(Number).filter(n => Number.isFinite(n) && n > 0)
    : [];
  return {
    ...(product as Product),
    saleType,
    unit: product.unit || defaults.unit,
    presets: presets.length ? presets : [...defaults.presets],
    minQty: Number(product.minQty) > 0 ? Math.round(Number(product.minQty)) : defaults.minQty,
    stepQty: Number(product.stepQty) > 0 ? Math.round(Number(product.stepQty)) : defaults.stepQty,
    maxQty: Number(product.maxQty) > 0 ? Math.round(Number(product.maxQty)) : null,
    stockKg: Number(product.stockKg) || 0,
    stockQty: Number(product.stockQty) || 0,
    enabled: product.enabled !== false,
    inStock: product.inStock !== false
  };
}

export function rulesOf(product: Partial<Product>): QtyRules {
  const saleType: SaleType = product.saleType === 'piece' ? 'piece' : 'weight';
  const defaults = saleType === 'piece' ? PIECE_DEFAULTS : WEIGHT_DEFAULTS;
  const presets = Array.isArray(product.presets) && product.presets.length ? product.presets : defaults.presets;
  return {
    saleType,
    unit: product.unit || defaults.unit,
    presets,
    minQty: Number(product.minQty) > 0 ? Math.round(Number(product.minQty)) : defaults.minQty,
    stepQty: Number(product.stepQty) > 0 ? Math.round(Number(product.stepQty)) : defaults.stepQty,
    maxQty: Number(product.maxQty) > 0 ? Math.round(Number(product.maxQty)) : null
  };
}

/** Stock in internal units (grams for weight, pieces for piece products). */
export function availableUnits(product: Partial<Product>): number {
  const rules = rulesOf(product);
  if (rules.saleType === 'piece') return Math.max(0, Math.round(Number(product.stockQty) || 0));
  return Math.max(0, Math.round((Number(product.stockKg) || 0) * 1000));
}

/** Can the customer buy this right now? */
export function isAvailable(product: Partial<Product>): boolean {
  return product.enabled !== false && product.inStock !== false && availableUnits(product) > 0;
}

/** Highest quantity allowed by stock and maxQty. */
export function maxAllowed(product: Partial<Product>): number {
  const rules = rulesOf(product);
  const stock = availableUnits(product);
  if (!isAvailable(product)) return 0;
  return rules.maxQty ? Math.min(stock, rules.maxQty) : stock;
}

/** Price in rupees for a quantity in internal units. */
export function lineTotal(product: Pick<Product, 'price'> & Partial<Product>, quantity: number): number {
  const rules = rulesOf(product);
  const qty = Math.max(0, Number(quantity) || 0);
  if (rules.saleType === 'piece') return roundMoney((Number(product.price) || 0) * qty);
  return roundMoney(((Number(product.price) || 0) * qty) / 1000);
}

export function formatQty(product: Partial<Product>, quantity: number): string {
  const rules = rulesOf(product);
  const qty = Math.max(0, Math.round(Number(quantity) || 0));
  if (rules.saleType === 'piece') {
    if (rules.unit === 'bunch') return `${qty} ${qty === 1 ? 'bunch' : 'bunches'}`;
    return `${qty} ${qty === 1 ? 'piece' : 'pieces'}`;
  }
  if (qty < 1000) return `${qty} g`;
  const kg = qty / 1000;
  return `${Number.isInteger(kg) ? kg : kg.toFixed(2).replace(/0$/, '')} kg`;
}

/** Short label for preset buttons and badges: 250g, 1kg, 3. */
export function presetLabel(product: Partial<Product>, value: number): string {
  const rules = rulesOf(product);
  if (rules.saleType === 'piece') return String(value);
  if (value >= 1000) {
    const kg = value / 1000;
    return `${Number.isInteger(kg) ? kg : kg.toFixed(2)}kg`;
  }
  return `${value}g`;
}

export function formatUnitPrice(product: Partial<Product>): string {
  const rules = rulesOf(product);
  if (rules.saleType === 'piece') return `₹${product.price}/${rules.unit === 'bunch' ? 'bunch' : 'piece'}`;
  return `₹${product.price}/kg`;
}

export function unitSuffix(product: Partial<Product>): string {
  const rules = rulesOf(product);
  if (rules.saleType === 'piece') return rules.unit === 'bunch' ? 'bunches' : 'pcs';
  return 'g';
}

export interface QtyCheck {
  ok: boolean;
  value: number;
  error: string;
}

/** Validates a quantity in internal units against min, max, stock and availability. */
export function validateQty(product: Partial<Product>, raw: number): QtyCheck {
  const rules = rulesOf(product);
  const qty = Number(raw);
  if (!Number.isFinite(qty) || !Number.isInteger(qty)) return { ok: false, value: 0, error: 'Enter a whole number' };
  if (qty <= 0) return { ok: false, value: 0, error: 'Quantity must be more than zero' };
  if (!isAvailable(product)) return { ok: false, value: 0, error: `${product.name ?? 'This item'} is not available today` };
  if (qty < rules.minQty) return { ok: false, value: qty, error: `Minimum is ${formatQty(product, rules.minQty)}` };
  if (rules.maxQty && qty > rules.maxQty) {
    return { ok: false, value: qty, error: `Maximum is ${formatQty(product, rules.maxQty)} per order` };
  }
  const stock = availableUnits(product);
  if (qty > stock) return { ok: false, value: qty, error: `Only ${formatQty(product, stock)} left` };
  return { ok: true, value: qty, error: '' };
}

/** First sensible quantity when adding a product to the basket. */
export function defaultQty(product: Partial<Product>): number {
  const rules = rulesOf(product);
  const max = maxAllowed(product);
  if (max < rules.minQty) return 0;
  const preset = rules.presets.find(p => p >= rules.minQty && p <= max);
  if (preset) return preset;
  return Math.min(max, rules.minQty);
}

/** Result of pressing + or − from the current quantity. */
export function steppedQty(product: Partial<Product>, current: number, direction: 1 | -1): number {
  const rules = rulesOf(product);
  const max = maxAllowed(product);
  if (max < rules.minQty) return 0;
  if (direction === 1) {
    if (current <= 0) return defaultQty(product);
    return Math.min(max, current + rules.stepQty);
  }
  if (current <= 0) return 0;
  if (current <= rules.minQty) return 0; // removing the item
  const next = current - rules.stepQty;
  return next < rules.minQty ? rules.minQty : next;
}

/** Quick-add from the basket builder: adds one step, or the first preset when empty. */
export function bumpedQty(product: Partial<Product>, current: number): number {
  const rules = rulesOf(product);
  const max = maxAllowed(product);
  if (max < rules.minQty) return current;
  if (current <= 0) return defaultQty(product);
  if (current >= max) return current;
  return Math.min(max, current + rules.stepQty);
}
