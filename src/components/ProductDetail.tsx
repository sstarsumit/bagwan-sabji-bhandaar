import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import type { Product } from '../data/veggies';
import { setQuantity, useCart } from '../store/cart';
import { availableUnits, formatQty, formatUnitPrice, isAvailable, lineTotal, maxAllowed } from '../lib/quantity';
import { addReview, formatReviewDate, loadReviews, type ProductReview } from '../lib/reviews';
import QuantitySelector from './QuantitySelector';

const NUTRITION_ROWS: { key: 'calories' | 'protein' | 'carbs' | 'fibre' | 'fat' | 'vitamins' | 'minerals' | 'omega'; label: string }[] = [
  { key: 'calories', label: 'Calories' },
  { key: 'protein', label: 'Protein' },
  { key: 'carbs', label: 'Carbohydrates' },
  { key: 'fibre', label: 'Fibre' },
  { key: 'fat', label: 'Fat' },
  { key: 'vitamins', label: 'Vitamins' },
  { key: 'minerals', label: 'Minerals' },
  { key: 'omega', label: 'Omega & fats' }
];

function Stars({ value }: { value: number }) {
  return (
    <span className="text-[12px] leading-none text-amber-500" aria-label={`${value} out of 5 stars`}>
      {'★'.repeat(value)}
      <span className="text-[var(--ink)]/20">{'★'.repeat(Math.max(0, 5 - value))}</span>
    </span>
  );
}

export default function ProductDetail({
  product,
  open,
  onClose,
  onOpenCart
}: {
  product: Product | null;
  open: boolean;
  onClose: () => void;
  onOpenCart?: () => void;
}) {
  const cart = useCart();
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewName, setReviewName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewDone, setReviewDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Keep the page still while the details sheet is open.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  // Load reviews and reset the comment form for each product.
  useEffect(() => {
    if (!open || !product) return;
    setReviews(loadReviews(product.id, product.name));
    setReviewName('');
    setReviewRating(5);
    setReviewText('');
    setReviewError('');
    setReviewDone(false);
  }, [open, product]);

  if (!open || !product) return null;

  const quantity = cart[product.id] ?? 0;
  const soldOut = !isAvailable(product);
  const available = availableUnits(product);
  const benefits = product.benefits ?? [];
  const nutrition = product.nutrition ?? null;
  const nutritionRows = nutrition
    ? NUTRITION_ROWS.filter(row => nutrition[row.key]).map(row => ({ label: row.label, value: nutrition[row.key] }))
    : [];

  const submitReview = (event: FormEvent) => {
    event.preventDefault();
    const name = reviewName.trim();
    const text = reviewText.trim();
    if (name.length < 2) {
      setReviewError('Please enter your name.');
      return;
    }
    if (text.length < 4) {
      setReviewError('Please write a short comment.');
      return;
    }
    const saved = addReview(product.id, { name, rating: reviewRating, text });
    setReviews(previous => [saved, ...previous]);
    setReviewName('');
    setReviewRating(5);
    setReviewText('');
    setReviewError('');
    setReviewDone(true);
  };

  const content = (
    <motion.div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-[var(--leaf-900)]/60 backdrop-blur-sm sm:items-center sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      role="dialog"
      aria-modal="true"
      aria-label={`${product.name} details`}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        style={{ maxHeight: '92dvh' }}
        className="relative max-h-[92vh] w-full max-w-[620px] touch-pan-y overflow-y-auto overscroll-contain rounded-t-[28px] bg-[var(--paper)] shadow-2xl sm:rounded-[28px]"
        onClick={event => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="sticky top-2 left-full z-20 mr-2 grid h-10 w-10 place-items-center rounded-full border border-[var(--leaf-900)]/10 bg-white text-[var(--leaf-900)] shadow sm:top-3 sm:mr-3 sm:h-9 sm:w-9"
          aria-label="Close product details"
        >
          ✕
        </button>

        <div className="mt-[-40px] sm:mt-[-36px]">
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="h-[170px] w-full object-cover sm:h-[230px]"
          />
          <div
            className="space-y-4 px-4 pb-8 pt-4 sm:space-y-5 sm:px-7 sm:pt-5"
            style={{ paddingBottom: 'max(2rem, env(safe-area-inset-bottom))' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="break-words font-display text-[1.35rem] font-black leading-tight text-[var(--leaf-900)] sm:text-[clamp(1.5rem,4vw,2rem)]">
                  {product.emoji} {product.name}
                </h2>
                <p className="mt-1 text-[12.5px] text-[var(--ink)]/55 sm:text-[13px]">{product.tagline}</p>
                <p className="mt-1 text-[11px] font-semibold text-emerald-700">✓ {product.freshness}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-display text-xl font-black text-[var(--leaf-600)] sm:text-2xl">₹{product.price}</p>
                <p className="text-[11px] text-[var(--ink)]/45">{formatUnitPrice(product).replace(/^₹[\d.]+/, '').trim()}</p>
                <p className="mt-1 text-[11px] text-[var(--ink)]/45">
                  {soldOut ? 'Sold out today' : `${formatQty(product, available)} available`}
                </p>
              </div>
            </div>

            {product.description && (
              <p className="text-[13px] leading-relaxed text-[var(--ink)]/65 sm:text-[13.5px]">{product.description}</p>
            )}

            <div className="rounded-2xl border border-[var(--leaf-900)]/8 bg-white p-3.5 sm:rounded-3xl sm:p-4">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--leaf-600)]">
                Choose quantity
              </p>
              {soldOut ? (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-center text-[12px] font-semibold text-red-700">
                  Sold out today — check back tomorrow morning.
                </p>
              ) : (
                <>
                  <QuantitySelector
                    product={product}
                    value={quantity}
                    onChange={next => setQuantity(product.id, next, maxAllowed(product))}
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[12.5px] sm:text-[13px]">
                    <span className="text-[var(--ink)]/50">
                      {quantity > 0 ? `${formatQty(product, quantity)} in basket` : 'Choose a quantity'}
                    </span>
                    <span className="font-bold text-[var(--leaf-900)]">
                      {quantity > 0 ? `₹${lineTotal(product, quantity)}` : formatUnitPrice(product)}
                    </span>
                  </div>
                  {quantity > 0 && onOpenCart && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCart();
                      }}
                      className="mt-3 min-h-[44px] w-full rounded-full bg-[var(--leaf-900)] py-2.5 text-[12.5px] font-semibold text-white sm:min-h-0 sm:text-[12px]"
                    >
                      Go to basket →
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Health benefits and nutrition */}
            {(benefits.length > 0 || nutritionRows.length > 0) && (
              <section aria-label="Health benefits and nutrition">
                <h3 className="font-display text-lg font-bold leading-tight text-[var(--leaf-900)] sm:text-xl">
                  Health benefits of {product.name}
                </h3>
                <p className="mt-0.5 text-[12px] text-[var(--ink)]/50">
                  Goodness in every bite, as per standard nutrition values.
                </p>

                {benefits.length > 0 && (
                  <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {benefits.map(benefit => (
                      <li
                        key={benefit}
                        className="flex items-start gap-2 rounded-2xl border border-[var(--leaf-900)]/8 bg-white px-3 py-2.5 text-[12.5px] font-semibold leading-snug text-[var(--leaf-900)]"
                      >
                        <span className="mt-[1px] shrink-0 text-[var(--leaf-600)]" aria-hidden>
                          ✓
                        </span>
                        {benefit}
                      </li>
                    ))}
                  </ul>
                )}

                {nutritionRows.length > 0 && nutrition && (
                  <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--leaf-900)]/8 bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 bg-[var(--cream)] px-3.5 py-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[var(--leaf-600)] sm:px-4">
                      <span>Nutrition</span>
                      <span>Per {nutrition.serving}</span>
                    </div>
                    <dl className="divide-y divide-[var(--leaf-900)]/6">
                      {nutritionRows.map(row => (
                        <div key={row.label} className="flex items-start justify-between gap-2 px-3.5 py-2.5 text-[12.5px] sm:gap-4 sm:px-4">
                          <dt className="shrink-0 font-semibold text-[var(--ink)]/55">{row.label}</dt>
                          <dd className="min-w-0 break-words text-right font-semibold text-[var(--leaf-900)]">{row.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}
              </section>
            )}

            {/* Customer reviews */}
            <section aria-label="Customer reviews" className="rounded-2xl border border-[var(--leaf-900)]/8 bg-white p-3.5 sm:rounded-3xl sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold leading-tight text-[var(--leaf-900)] sm:text-xl">Customer reviews</h3>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cream)] px-3 py-1 text-[11.5px] font-semibold text-[var(--leaf-900)]">
                  <Stars value={Math.round(product.rating)} />
                  {product.rating} · {product.reviews} ratings
                </span>
              </div>
              <p className="mt-1 text-[12px] text-[var(--ink)]/50">
                Comments from customers who bought {product.name}.
              </p>

              <ul className="mt-3 space-y-2.5">
                {reviews.map(review => (
                  <li key={review.id} className="rounded-2xl bg-[var(--cream)]/70 px-3 py-3 sm:px-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--leaf-900)] text-[11px] font-bold text-[var(--lime)]">
                          {review.name.charAt(0).toUpperCase()}
                        </span>
                        <span className="truncate text-[12.5px] font-bold text-[var(--leaf-900)]">
                          {review.name}
                          {review.mine && (
                            <span className="ml-1.5 rounded-full bg-[var(--leaf-900)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--lime)]">
                              You
                            </span>
                          )}
                        </span>
                      </div>
                      <Stars value={review.rating} />
                    </div>
                    <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--ink)]/70">{review.text}</p>
                    <p className="mt-1.5 text-[10.5px] text-[var(--ink)]/40">{formatReviewDate(review.date)}</p>
                  </li>
                ))}
              </ul>

              <form onSubmit={submitReview} className="mt-4 rounded-2xl border border-[var(--leaf-900)]/8 bg-[var(--paper)] p-3 sm:p-3.5">
                <p className="text-[12.5px] font-bold text-[var(--leaf-900)]">Write a comment</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-[11.5px] font-semibold text-[var(--ink)]/55">Your rating</span>
                  <div className="flex items-center gap-0.5 sm:gap-1">
                    {[1, 2, 3, 4, 5].map(star => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        aria-label={`${star} star`}
                        aria-pressed={reviewRating === star}
                        className={`grid h-9 w-9 place-items-center text-[22px] leading-none transition sm:h-8 sm:w-8 sm:text-[20px] ${
                          star <= reviewRating ? 'text-amber-500' : 'text-[var(--ink)]/20'
                        }`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  value={reviewName}
                  onChange={event => {
                    setReviewName(event.target.value);
                    setReviewDone(false);
                  }}
                  placeholder="Your name"
                  maxLength={40}
                  autoComplete="name"
                  className="mt-2 w-full rounded-xl border border-[var(--leaf-900)]/10 bg-white px-3 py-2.5 text-[16px] text-[var(--leaf-900)] outline-none focus:border-[var(--leaf-500)] sm:mt-2.5 sm:py-2 sm:text-[13px]"
                />
                <textarea
                  value={reviewText}
                  onChange={event => {
                    setReviewText(event.target.value);
                    setReviewDone(false);
                  }}
                  placeholder={`Share your comment about ${product.name}`}
                  rows={3}
                  maxLength={300}
                  className="mt-2 w-full resize-none rounded-xl border border-[var(--leaf-900)]/10 bg-white px-3 py-2.5 text-[16px] text-[var(--leaf-900)] outline-none focus:border-[var(--leaf-500)] sm:py-2 sm:text-[13px]"
                />
                {reviewError && <p className="mt-2 text-[11.5px] font-semibold text-red-600">{reviewError}</p>}
                {reviewDone && (
                  <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-[11.5px] font-semibold text-emerald-800">
                    Thank you! Your comment is added.
                  </p>
                )}
                <button
                  type="submit"
                  className="mt-2.5 min-h-[44px] w-full rounded-full bg-[var(--leaf-900)] py-2.5 text-[13px] font-bold text-[var(--lime)] transition hover:bg-[var(--leaf-600)] sm:min-h-0 sm:text-[12.5px]"
                >
                  Post comment
                </button>
              </form>
            </section>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
