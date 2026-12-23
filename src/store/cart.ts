import { useSyncExternalStore } from 'react';

/**
 * Cart quantities are stored in internal units:
 *   weight products -> integer grams
 *   piece products  -> integer pieces
 * Product config decides how the number is shown and priced.
 */
export type Cart = Record<string, number>;

const KEY = 'bagwan-sabji-bhandaar.cart.v2';

function read(): Cart {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Cart = {};
    for (const [id, value] of Object.entries(parsed ?? {})) {
      const qty = Number(value);
      if (Number.isInteger(qty) && qty > 0) clean[id] = qty;
    }
    return clean;
  } catch {
    return {};
  }
}

let state: Cart = read();
const listeners = new Set<() => void>();

function emit() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable — cart still works in memory */
  }
  listeners.forEach(fn => fn());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return state;
}

export function useCart(): Cart {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Sets an exact quantity in internal units (integer grams or pieces).
 * Values are clamped to [0, max]. Zero removes the product from the cart.
 */
export function setQuantity(id: string, quantity: number, max = Infinity) {
  const rounded = Math.round(Number(quantity) || 0);
  const next = Math.max(0, Math.min(rounded, Math.floor(max)));
  state = { ...state };
  if (next <= 0) delete state[id];
  else state[id] = next;
  emit();
}

/** Adds a delta in internal units, clamped to [0, max]. */
export function addQuantity(id: string, delta: number, max = Infinity) {
  setQuantity(id, (state[id] ?? 0) + Math.round(Number(delta) || 0), max);
}

export function removeLine(id: string) {
  if (!(id in state)) return;
  state = { ...state };
  delete state[id];
  emit();
}

export function clearCart() {
  state = {};
  emit();
}

/** Number of different products in the cart. */
export function cartCount(cart: Cart) {
  return Object.keys(cart).length;
}

export function cartLines(cart: Cart) {
  return Object.entries(cart)
    .filter(([, quantity]) => quantity > 0)
    .map(([productId, quantity]) => ({ productId, quantity }));
}
