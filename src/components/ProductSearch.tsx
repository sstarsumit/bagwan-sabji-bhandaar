import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Product } from '../data/veggies';
import { setQuantity, useCart } from '../store/cart';
import { defaultQty, formatQty, formatUnitPrice, isAvailable, maxAllowed } from '../lib/quantity';

interface ProductSearchProps {
  open: boolean;
  onClose: () => void;
  products: Product[];
  /** Opens the full product detail popup. */
  onPick: (product: Product) => void;
}

const QUICK_TERMS = ['Tomato', 'Potato', 'Spinach', 'Lemon', 'Fruits'];

export default function ProductSearch({ open, onClose, products, onPick }: ProductSearchProps) {
  const cart = useCart();
  const [query, setQuery] = useState('');
  const [addedId, setAddedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const addedTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setAddedId(null);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 120);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (addedTimer.current) window.clearTimeout(addedTimer.current);
    };
  }, []);

  const results = useMemo(() => {
    const terms = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (terms.length === 0) return products;
    return products.filter(product => {
      const haystack = [product.name, product.tagline, product.category, product.description, product.emoji]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return terms.every(term => haystack.includes(term));
    });
  }, [products, query]);

  const quickAdd = (product: Product) => {
    if (!isAvailable(product)) return;
    const existing = cart[product.id] ?? 0;
    const next = existing > 0 ? existing : defaultQty(product);
    setQuantity(product.id, next, maxAllowed(product));
    setAddedId(product.id);
    if (addedTimer.current) window.clearTimeout(addedTimer.current);
    addedTimer.current = window.setTimeout(() => setAddedId(null), 1600);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] bg-[var(--paper)] sm:flex sm:items-start sm:justify-center sm:bg-[var(--leaf-900)]/60 sm:p-4 sm:pt-[7vh] sm:backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-label="Search products"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="flex h-full w-full flex-col overflow-hidden bg-[var(--paper)] sm:h-[82vh] sm:max-w-[620px] sm:rounded-[28px] sm:shadow-2xl"
            onClick={event => event.stopPropagation()}
          >
            {/* Search bar */}
            <div className="flex items-center gap-2 border-b border-[var(--leaf-900)]/8 px-4 py-3 sm:px-5">
              <label className="relative flex min-w-0 flex-1 items-center">
                <span className="sr-only">Search products</span>
                <svg
                  viewBox="0 0 24 24"
                  className="pointer-events-none absolute left-3.5 h-[18px] w-[18px] text-[var(--ink)]/40"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.2-3.2" />
                </svg>
                <input
                  ref={inputRef}
                  type="search"
                  inputMode="search"
                  enterKeyHint="search"
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder="Search sabzi, fruit or category…"
                  className="h-12 w-full rounded-2xl border border-[var(--leaf-900)]/10 bg-white pl-11 pr-10 text-[15px] text-[var(--leaf-900)] outline-none transition placeholder:text-[var(--ink)]/35 focus:border-[var(--leaf-500)]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                    className="absolute right-2 grid h-8 w-8 place-items-center rounded-full text-[15px] text-[var(--ink)]/40 hover:bg-[var(--cream)]"
                    aria-label="Clear search"
                  >
                    ✕
                  </button>
                )}
              </label>
              <button
                type="button"
                onClick={onClose}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[var(--leaf-900)]/10 bg-white text-[var(--leaf-900)] sm:h-11 sm:w-11"
                aria-label="Close search"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
              {/* Quick chips */}
              <div className="flex flex-wrap gap-2">
                {QUICK_TERMS.map(term => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className={`rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${
                      query.trim().toLowerCase() === term.toLowerCase()
                        ? 'border-[var(--leaf-900)] bg-[var(--leaf-900)] text-white'
                        : 'border-[var(--leaf-900)]/10 bg-white text-[var(--ink)]/60'
                    }`}
                  >
                    {term}
                  </button>
                ))}
              </div>

              <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--ink)]/35">
                {query.trim()
                  ? `${results.length} ${results.length === 1 ? 'product' : 'products'} found`
                  : `All ${products.length} products`}
              </p>

              {results.length === 0 ? (
                <div className="mt-4 grid place-content-center gap-2 rounded-3xl border border-[var(--leaf-900)]/8 bg-white px-5 py-12 text-center">
                  <span className="text-4xl">🔍</span>
                  <h3 className="font-display text-lg font-bold text-[var(--leaf-900)]">No product found</h3>
                  <p className="text-[13px] leading-relaxed text-[var(--ink)]/50">
                    Try a simple name like tomato, potato, spinach or fruits.
                  </p>
                </div>
              ) : (
                <ul className="mt-2 space-y-2">
                  {results.map(product => {
                    const soldOut = !isAvailable(product);
                    const inCart = (cart[product.id] ?? 0) > 0;
                    return (
                      <li
                        key={product.id}
                        className="flex items-center gap-2 rounded-2xl border border-[var(--leaf-900)]/8 bg-white p-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => onPick(product)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <img
                            src={product.image}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="h-14 w-14 shrink-0 rounded-xl object-cover"
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-[14px] font-bold text-[var(--leaf-900)]">
                              {product.name}
                            </span>
                            <span className="mt-0.5 block truncate text-[11.5px] text-[var(--ink)]/45">
                              {product.tagline || product.category}
                            </span>
                            <span className="mt-1 block text-[12px] font-semibold text-[var(--leaf-600)]">
                              ₹{product.price}{' '}
                              <span className="font-normal text-[var(--ink)]/45">
                                {formatUnitPrice(product).replace(/^₹[\d.]+/, '').trim()}
                              </span>
                              {inCart && (
                                <span className="ml-2 font-semibold text-[var(--leaf-900)]">
                                  · {formatQty(product, cart[product.id])} in basket
                                </span>
                              )}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => quickAdd(product)}
                          disabled={soldOut}
                          className={`h-10 shrink-0 rounded-full px-3.5 text-[12px] font-bold transition disabled:cursor-not-allowed disabled:bg-[var(--ink)]/10 disabled:text-[var(--ink)]/40 ${
                            addedId === product.id
                              ? 'bg-[var(--leaf-600)] text-white'
                              : 'bg-[var(--leaf-900)] text-[var(--lime)]'
                          }`}
                          aria-label={`Add ${product.name} to basket`}
                        >
                          {soldOut
                            ? 'Sold out'
                            : addedId === product.id || inCart
                              ? 'Added ✓'
                              : '+ Add'}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <p className="border-t border-[var(--leaf-900)]/8 px-4 py-3 text-center text-[11px] text-[var(--ink)]/40 sm:px-5">
              Tap a product to see health benefits, nutrition and quantity.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
