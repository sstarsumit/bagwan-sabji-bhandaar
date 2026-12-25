import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Product } from '../data/veggies';
import { setQuantity, useCart } from '../store/cart';
import QuantitySelector from './QuantitySelector';
import ProductDetail from './ProductDetail';
import {
  availableUnits,
  formatQty,
  formatUnitPrice,
  isAvailable,
  lineTotal,
  maxAllowed
} from '../lib/quantity';

function stockLabel(product: Product) {
  const available = availableUnits(product);
  if (!isAvailable(product)) return { text: 'Sold out', tone: 'bg-red-100 text-red-700' };
  const threshold = product.lowStockThreshold ?? (product.saleType === 'piece' ? 5 : 2000);
  if (available <= threshold) {
    return { text: `Only ${formatQty(product, available)} left`, tone: 'bg-amber-100 text-amber-800' };
  }
  // In-stock products need no badge — keeps the card clean.
  return { text: '', tone: '' };
}

export default function ProductCard({
  product,
  compact = false
}: {
  product: Product;
  compact?: boolean;
}) {
  const cart = useCart();
  const [detailOpen, setDetailOpen] = useState(false);
  const quantity = cart[product.id] ?? 0;
  const soldOut = !isAvailable(product);
  const badge = stockLabel(product);
  const available = availableUnits(product);
  const linePrice = lineTotal(product, quantity);

  return (
    <motion.article
      whileHover={{ y: -6 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      className={`group relative flex h-full w-full min-w-0 flex-col overflow-hidden rounded-[22px] border bg-white shadow-[0_2px_2px_rgba(4,18,10,0.03),0_18px_40px_-28px_rgba(4,18,10,0.35)] transition-colors duration-200 sm:rounded-[26px] ${
        quantity > 0 ? 'border-[var(--leaf-600)]/45' : 'border-[var(--leaf-900)]/8'
      }`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--cream)]">
        <motion.img
          src={product.image}
          alt={product.name}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
          whileHover={{ scale: 1.08 }}
          transition={{ type: 'spring', stiffness: 240, damping: 20 }}
        />
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />

        {badge.text && (
          <span className={`absolute left-2 top-2 max-w-[calc(50%-8px)] truncate rounded-full px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wide sm:left-3 sm:top-3 sm:max-w-none sm:px-2.5 sm:py-1 sm:text-[10px] ${badge.tone}`}>
            {badge.text}
          </span>
        )}

        {product.popular && (
          <span className="absolute right-2 top-2 rounded-full bg-[var(--leaf-900)] px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wide text-[var(--lime)] sm:right-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[10px]">
            Bestseller
          </span>
        )}

        <span className="absolute bottom-3 right-3 hidden rounded-full border border-white/60 bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[var(--ink)]/70 backdrop-blur sm:inline-flex">
          ★ {product.rating} · {product.reviews}
        </span>

        <AnimatePresence>
          {quantity > 0 && (
            <motion.span
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="absolute bottom-2.5 left-2.5 rounded-full bg-[var(--lime)] px-2 py-0.5 text-[9px] font-bold text-[var(--leaf-900)] shadow sm:bottom-3 sm:left-3 sm:px-2.5 sm:py-1 sm:text-[10px]"
            >
              <span className="sm:hidden">{formatQty(product, quantity)} ✓</span>
              <span className="hidden sm:inline">
                {formatQty(product, quantity)} in basket · ₹{linePrice.toFixed(linePrice % 1 === 0 ? 0 : 2)}
              </span>
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-4">
        <div className="flex min-w-0 items-start justify-between gap-1.5 sm:gap-2">
          <div className="min-w-0 flex-1">
            <h4 className="line-clamp-2 break-words text-[13px] font-bold leading-tight text-[var(--leaf-900)] sm:text-[15px]">{product.name}</h4>
            <p className="mt-1 hidden text-[11px] leading-snug text-[var(--ink)]/45 sm:block">{product.tagline}</p>
            <p className="mt-1 hidden text-[10px] font-semibold text-emerald-700 sm:block">✓ {product.freshness}</p>
            <button
              type="button"
              onClick={() => setDetailOpen(true)}
              className="mt-1 max-w-full break-words text-left text-[10px] font-semibold leading-snug text-[var(--leaf-600)] underline underline-offset-2 hover:text-[var(--leaf-900)] sm:mt-1.5 sm:text-[11px]"
            >
              Health &amp; details
            </button>
          </div>
          <div className="shrink-0 text-right">
            <p className="whitespace-nowrap text-[13px] font-bold leading-tight text-[var(--leaf-600)] sm:text-[15px]">₹{product.price}</p>
            <p className="whitespace-nowrap text-[9.5px] leading-tight text-[var(--ink)]/45 sm:text-[10px]">{formatUnitPrice(product).replace(/^₹[\d.]+/, '').trim()}</p>
            <p className="mt-1 hidden text-[10px] text-[var(--ink)]/40 sm:block">
              {soldOut ? '0 available' : `${formatQty(product, available)} available`}
            </p>
          </div>
        </div>

        <div className="mt-auto pt-2.5 sm:pt-3">
          {soldOut ? (
            <button
              type="button"
              disabled
              className="w-full cursor-not-allowed rounded-full bg-[var(--ink)]/10 py-2.5 text-[12px] font-semibold text-[var(--ink)]/40 sm:py-3 sm:text-[13px]"
            >
              Sold out today
            </button>
          ) : (
            <QuantitySelector
              product={product}
              value={quantity}
              compact
              onChange={next => setQuantity(product.id, next, maxAllowed(product))}
            />
          )}
        </div>
      </div>

      <ProductDetail
        product={product}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
      />
    </motion.article>
  );
}
