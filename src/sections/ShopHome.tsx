import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { Product } from '../data/veggies';
import type { CatalogState } from '../hooks/useProducts';
import { cartCount, setQuantity, useCart } from '../store/cart';
import {
  bumpedQty,
  defaultQty,
  formatQty,
  formatUnitPrice,
  isAvailable,
  lineTotal,
  maxAllowed,
  presetLabel,
  steppedQty
} from '../lib/quantity';
import ProductCard from '../components/ProductCard';
import ProductSearch from '../components/ProductSearch';
import ProductDetail from '../components/ProductDetail';
import Reveal from '../components/Reveal';
import Footer from '../components/Footer';
import SeasonalSection from '../components/SeasonalSection';

const WHATSAPP = 'https://wa.me/917610949115?text=Hi%2C%20I%27d%20like%20to%20order%20vegetables';

function SectionHead({
  kicker,
  title,
  subtitle,
  align = 'left'
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
}) {
  return (
    <Reveal className={align === 'center' ? 'text-center' : ''}>
      <span className="inline-flex items-center gap-2 rounded-full border border-[var(--leaf-900)]/10 bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--leaf-600)]">
        {kicker}
      </span>
      <h2 className="font-display mt-3 text-[clamp(1.6rem,6.5vw,3rem)] font-black text-[var(--leaf-900)] sm:mt-4">
        {title}
      </h2>
      {subtitle && (
        <p className={`mt-2.5 max-w-[560px] text-[13.5px] leading-relaxed text-[var(--ink)]/55 sm:mt-3 sm:text-[15px] ${align === 'center' ? 'mx-auto' : ''}`}>
          {subtitle}
        </p>
      )}
    </Reveal>
  );
}

function Nav({
  cartQty,
  onOpenCart,
  onOpenSearch,
  onAccount,
  userName,
  status
}: {
  cartQty: number;
  onOpenCart: () => void;
  onOpenSearch: () => void;
  onAccount: () => void;
  userName?: string;
  status: 'live' | 'fallback';
}) {
  return (
    <>
      <div className="sticky top-0 z-50 px-2.5 pt-2 sm:px-5 sm:pt-3">
        <nav className="mx-auto flex max-w-[1240px] items-center justify-between gap-1.5 rounded-full border border-[var(--leaf-900)]/8 bg-[var(--paper)] px-2 py-1.5 shadow-[0_10px_40px_-24px_rgba(4,18,10,0.5)] sm:gap-2 sm:px-5 sm:py-3">
          <a href="#top" className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white p-1 shadow-sm ring-1 ring-[var(--leaf-900)]/8 sm:h-20 sm:w-20 sm:rounded-2xl sm:p-2">
              <img src="/brand/logo.webp" alt="Bagwan Sabji Bhandaar logo" className="h-full w-full object-contain" />
            </span>
            <span className="min-w-0 flex-1 leading-none">
              <span className="font-display block break-words text-[12.5px] font-bold leading-[1.08] tracking-tight text-[var(--leaf-900)] sm:truncate sm:text-[22px] sm:leading-none">
                Bagwan Sabji Bhandaar
              </span>
              <span className="mt-1 hidden text-[10px] uppercase tracking-[0.18em] text-[var(--ink)]/35 sm:block">
                Fresh Sabzi, Seedha Aapke Ghar
              </span>
            </span>
          </a>

          <div className="hidden items-center gap-5 text-[13px] font-medium text-[var(--ink)]/60 lg:flex">
            {[
              ['Home', '#top'],
              ['Vegetables', '#shop'],
              ['Fruits', '#fruits'],
              ['Fresh arrivals', '#arrivals']
            ].map(([label, href]) => (
              <a key={label} href={href} className="transition-colors hover:text-[var(--leaf-600)]">
                {label}
              </a>
            ))}
            <button onClick={onAccount} className="transition-colors hover:text-[var(--leaf-600)]">
              My orders
            </button>
            <a href="#/about" className="transition-colors hover:text-[var(--leaf-600)]">
              About us
            </a>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <span className="hidden items-center gap-1.5 rounded-full bg-[var(--cream)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--leaf-600)] xl:inline-flex">
              <span className={`h-1.5 w-1.5 rounded-full ${status === 'live' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              {status === 'live' ? 'Live' : 'Offline'}
            </span>
            <button
              type="button"
              onClick={onOpenSearch}
              className="flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--leaf-900)]/10 bg-white px-0 text-[12px] font-semibold text-[var(--leaf-900)] transition hover:bg-[var(--cream)] sm:h-auto sm:w-auto sm:px-3.5 sm:py-2"
              aria-label="Search products"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.2-3.2" />
              </svg>
              <span className="hidden sm:inline">Search</span>
            </button>
            <button
              onClick={onAccount}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--leaf-900)]/10 bg-white text-[12px] font-semibold text-[var(--leaf-900)] transition hover:bg-[var(--cream)] sm:h-auto sm:w-auto sm:gap-2 sm:px-3 sm:py-2"
              aria-label={userName ? 'Open your account' : 'Sign in'}
            >
              <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--leaf-900)] text-[10px] font-bold text-[var(--lime)]">
                {userName ? userName.trim().charAt(0).toUpperCase() : '👤'}
              </span>
              <span className="hidden sm:inline">{userName ? userName.split(' ')[0] : 'Login'}</span>
            </button>
            <button
              onClick={onOpenCart}
              className="relative flex h-10 shrink-0 items-center gap-1 rounded-full bg-[var(--leaf-900)] px-2 text-[12px] font-semibold text-white transition hover:bg-[var(--leaf-700)] sm:h-auto sm:gap-2 sm:px-4 sm:py-2"
              aria-label={`Open basket with ${cartQty} items`}
            >
              <span aria-hidden>🧺</span>
              <span className="hidden sm:inline">Basket</span>
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--lime)] px-1 text-[10px] font-bold text-[var(--leaf-900)]">
                {cartQty}
              </span>
            </button>
          </div>
        </nav>
      </div>

      <div
        className="no-scrollbar mx-auto mt-2 flex max-w-[1240px] snap-x flex-nowrap gap-1.5 overflow-x-auto overscroll-x-contain px-3 pb-1.5 sm:px-5 lg:hidden"
        aria-label="Shop sections"
      >
        {[
          ['Home', '#top'],
          ['Vegetables', '#shop'],
          ['Fruits', '#fruits'],
          ['Seasonal', '#seasonal-picks'],
          ['Baskets', '#baskets'],
          ['Contact', '#contact'],
          ['About', '#/about']
        ].map(([label, href]) => (
          <a
            key={label}
            href={href}
            className="shrink-0 snap-start whitespace-nowrap rounded-full border border-[var(--leaf-900)]/10 bg-white px-3 py-1.5 text-[11px] font-semibold text-[var(--ink)]/60"
          >
            {label}
          </a>
        ))}
      </div>
    </>
  );
}

export default function ShopHome({
  catalog,
  onOpenCart,
  onAccount,
  userName
}: {
  catalog: CatalogState;
  onOpenCart: () => void;
  onAccount: () => void;
  userName?: string;
}) {
  const cart = useCart();
  const reduced = useReducedMotion();
  const { products, categories, baskets, status } = catalog;
  const [seasonFilter, setSeasonFilter] = useState<'all' | 'seasonal'>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const cartQty = cartCount(cart);

  const vegetables = useMemo(() => products.filter(p => p.category !== 'Fruits'), [products]);
  const fruits = useMemo(() => products.filter(p => p.category === 'Fruits'), [products]);

  const seasonal = useMemo(() => {
    const list = products.filter(p => p.seasonal);
    return seasonFilter === 'seasonal' ? list : products.slice(-4);
  }, [products, seasonFilter]);

  const builderTotal = useMemo(
    () =>
      Object.entries(cart).reduce((sum, [id, qty]) => {
        const product = products.find(p => p.id === id);
        return sum + (product ? lineTotal(product, qty) : 0);
      }, 0),
    [cart, products]
  );

  return (
    <div id="top" className={`relative w-full max-w-full overflow-x-clip bg-[var(--paper)] ${cartQty > 0 ? 'pb-24 md:pb-0' : ''}`}>
      <Nav
        cartQty={cartQty}
        onOpenCart={onOpenCart}
        onOpenSearch={() => setSearchOpen(true)}
        onAccount={onAccount}
        userName={userName}
        status={status}
      />

      {/* Shop intro band — desktop only, mobile has a compact hero */}
      <section className="relative hidden overflow-hidden px-5 pb-10 pt-12 md:block sm:px-8 sm:pt-16">
        <div className="mx-auto grid max-w-[1240px] items-end gap-8 md:grid-cols-[1.2fr_0.8fr]">
          <Reveal>
            <h2 className="font-display text-[clamp(2rem,5.4vw,3.6rem)] font-black leading-[0.95] text-[var(--leaf-900)]">
              Weigh it yourself.
              <br />
              <span className="text-gradient-dark">Not a fixed pack.</span>
            </h2>
            <p className="mt-4 max-w-[520px] text-[15px] leading-relaxed text-[var(--ink)]/55">
              Everything on this page was picked this morning within 2 km of you. Drag any quantity to
              the gram — we weigh, pack and deliver in an hour.
            </p>
          </Reveal>

          <Reveal delay={0.12}>
            <div className="grid grid-cols-2 gap-2 rounded-3xl border border-[var(--leaf-900)]/8 bg-white p-3">
              {[
                ['🌿', '100% Fresh Guarantee'],
                ['🚚', 'Doorstep Delivery'],
                ['✅', 'Best Quality'],
                ['🤝', 'Local Trust']
              ].map(([icon, label]) => (
                <div
                  key={label}
                  className="flex items-center gap-2.5 rounded-2xl bg-[var(--cream)] px-3 py-3"
                >
                  <span className="text-lg leading-none">{icon}</span>
                  <span className="text-[11px] font-semibold leading-tight text-[var(--leaf-900)]">{label}</span>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Fresh arrivals */}
      <section id="arrivals" className="mx-auto max-w-[1240px] scroll-mt-28 px-4 py-9 sm:px-8 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
          <SectionHead
            kicker="Just picked"
            title="Today's fresh arrivals"
            subtitle="Ranked by how recently they left the ground."
          />
          <span className="rounded-full border border-[var(--leaf-900)]/10 bg-white px-3 py-1.5 text-[11px] font-semibold text-[var(--ink)]/50">
            {products.length} varieties live
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 items-stretch gap-2.5 sm:mt-8 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-5">
          {products.slice(0, 5).map((product, index) => (
            <Reveal key={product.id} delay={index * 0.05} className="h-full min-w-0">
              <ProductCard product={product} />
            </Reveal>
          ))}
        </div>
      </section>

      {/* Season's Fresh Picks — active seasonal collection from admin */}
      <SeasonalSection products={products} />

      {/* Fresh fruits */}
      <section id="fruits" className="scroll-mt-28 border-y border-[var(--leaf-900)]/8 bg-[var(--cream)] py-14">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
          <SectionHead
            kicker="Sweet & ripe"
            title="Fresh fruits"
            subtitle="A small, honest fruit counter — same-day picked, never cold-stored."
          />
          <div className="mt-7 grid grid-cols-2 items-stretch gap-2.5 sm:mt-8 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-4">
            {fruits.map((product, index) => (
              <Reveal key={product.id} delay={index * 0.05} className="h-full min-w-0">
                <ProductCard product={product} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Vegetables grid */}
      <section id="shop" className="mx-auto max-w-[1240px] scroll-mt-28 px-4 py-10 sm:px-8 sm:py-14">
        <SectionHead kicker="Full counter" title="All vegetables" />
        <div className="mt-5 grid grid-cols-2 items-stretch gap-2.5 sm:mt-8 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-5">
          {vegetables.map((product, index) => (
            <Reveal key={product.id} delay={index * 0.03} className="h-full min-w-0">
              <ProductCard product={product} compact />
            </Reveal>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="mt-8 border-y border-[var(--leaf-900)]/8 bg-[var(--cream)] py-14">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
          <SectionHead kicker="Browse" title="Shop by category" />
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((category, index) => (
              <Reveal key={category.id} delay={index * 0.04}>
                <motion.a
                  href="#shop"
                  whileHover={{ y: -5 }}
                  className="group flex flex-col items-center gap-1 rounded-3xl border border-[var(--leaf-900)]/8 bg-white px-3 py-6 text-center transition-shadow hover:shadow-[0_24px_50px_-30px_rgba(4,18,10,0.5)]"
                >
                  <img
                    src={category.image}
                    alt={category.name}
                    loading="lazy"
                    className="h-16 w-16 rounded-2xl object-cover shadow-sm transition-transform duration-300 group-hover:scale-110"
                  />
                  <span className="mt-1 text-[13px] font-semibold text-[var(--leaf-900)]">{category.name}</span>
                  <span className="text-[11px] text-[var(--ink)]/40">{category.count} items</span>
                </motion.a>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Basket builder */}
      <section className="mx-auto max-w-[1240px] px-4 py-12 sm:px-8 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
          <div>
            <SectionHead
              kicker="DIY crate"
              title="Build your own basket"
              subtitle="Tap a vegetable to add a portion. Adjust it in the basket to the exact gram you need."
            />

            <div className="mt-7 flex flex-wrap gap-2.5">
              {products.map(product => {
                const quantity = cart[product.id] ?? 0;
                return (
                  <motion.button
                    key={product.id}
                    onClick={() => setQuantity(product.id, bumpedQty(product, quantity), maxAllowed(product))}
                    disabled={!isAvailable(product)}
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.95 }}
                    className={`relative h-12 w-12 overflow-hidden rounded-2xl border transition-all disabled:cursor-not-allowed disabled:opacity-35 sm:h-14 sm:w-14 ${
                      quantity > 0
                        ? 'border-[var(--leaf-900)] shadow-[0_12px_30px_-14px_rgba(4,18,10,0.8)] ring-2 ring-[var(--leaf-900)]'
                        : 'border-[var(--leaf-900)]/10 bg-white'
                    }`}
                    title={`${product.name} · ${formatUnitPrice(product)}`}
                    aria-label={`Add ${product.name}`}
                  >
                    <img
                      src={product.image}
                      alt={product.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    {quantity > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--lime)] px-1 text-[10px] font-bold text-[var(--leaf-900)]">
                        {presetLabel(product, quantity)}
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>

            <AnimatePresence>
              {cartQty > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="mt-7 space-y-2"
                >
                  {Object.entries(cart).map(([id, quantity]) => {
                    const product = products.find(p => p.id === id);
                    if (!product) return null;
                    return (
                      <motion.div
                        key={id}
                        layout
                        className="flex items-center gap-3 rounded-2xl border border-[var(--leaf-900)]/8 bg-white px-3 py-2"
                      >
                        <img
                          src={product.image}
                          alt=""
                          className="h-9 w-9 rounded-lg object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold text-[var(--leaf-900)]">{product.name}</p>
                          <p className="text-[11px] text-[var(--ink)]/45">
                            {formatQty(product, quantity)} · ₹{lineTotal(product, quantity)}
                          </p>
                        </div>
                        <button
                          onClick={() => setQuantity(id, steppedQty(product, quantity, -1), maxAllowed(product))}
                          className="grid h-7 w-7 place-items-center rounded-full bg-[var(--cream)] text-sm font-bold"
                          aria-label={`Reduce ${product.name}`}
                        >
                          −
                        </button>
                        <button
                          onClick={() => setQuantity(id, 0)}
                          className="text-[11px] text-[var(--ink)]/35 hover:text-red-600"
                        >
                          ×
                        </button>
                      </motion.div>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Sticky summary */}
          <Reveal delay={0.1}>
            <div className="overflow-hidden rounded-[32px] bg-[var(--leaf-900)] p-6 text-white lg:sticky lg:top-24">
              <div className="aurora aurora-a -right-10 -top-16 opacity-25" />
              <div className="relative">
                <p className="text-[10px] uppercase tracking-[0.26em] text-white/40">Live crate</p>
                <h3 className="font-display mt-2 text-2xl font-black">
                  {cartQty > 0 ? `${cartQty} ${cartQty === 1 ? 'item' : 'items'} picked` : 'An empty crate'}
                </h3>

                <div className="relative mx-auto my-6 grid h-40 w-40 place-items-center">
                  <motion.div
                    animate={reduced ? {} : { rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 26, ease: 'linear' }}
                    className="absolute inset-0 rounded-full border border-dashed border-white/20"
                  />
                  <span className="text-[68px] drop-shadow-2xl">🧺</span>
                  {Object.entries(cart).slice(0, 6).map(([id], index) => {
                    const product = products.find(p => p.id === id);
                    if (!product) return null;
                    const angle = (index / 6) * Math.PI * 2;
                    return (
                      <motion.img
                        key={id}
                        src={product.image}
                        alt={product.name}
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="absolute h-10 w-10 rounded-full object-cover shadow-lg ring-2 ring-white"
                        style={{
                          left: `${50 + Math.cos(angle) * 38}%`,
                          top: `${50 + Math.sin(angle) * 38}%`,
                          translate: '-50% -50%'
                        }}
                      />
                    );
                  })}
                </div>

                <div className="flex items-end justify-between border-t border-white/10 pt-4">
                  <span className="text-[11px] uppercase tracking-[0.2em] text-white/40">Total</span>
                  <span className="font-display text-3xl font-black text-[var(--lime)]">₹{builderTotal.toFixed(0)}</span>
                </div>

                <button
                  onClick={onOpenCart}
                  disabled={cartQty === 0}
                  className="sheen mt-5 w-full rounded-full bg-[var(--lime)] py-3.5 text-sm font-bold text-[var(--leaf-900)] transition hover:bg-[#d6ff6f] disabled:opacity-40"
                >
                  Review basket
                </button>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Family baskets */}
      <section id="baskets" className="scroll-mt-24 border-y border-[var(--leaf-900)]/8 bg-[var(--cream)] py-16">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
          <SectionHead
            kicker="Subscriptions"
            title="Weekly family baskets"
            subtitle="One crate, every week, at a fixed price. Pause anytime."
            align="center"
          />
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {baskets.map((basket, index) => (
              <Reveal key={basket.id} delay={index * 0.08}>
                <article
                  className={`relative flex h-full flex-col rounded-[30px] border p-6 transition-transform hover:-translate-y-1.5 ${
                    basket.popular
                      ? 'border-[var(--leaf-900)] bg-[var(--leaf-900)] text-white shadow-[0_30px_60px_-30px_rgba(4,18,10,0.7)]'
                      : 'border-[var(--leaf-900)]/8 bg-white'
                  }`}
                >
                  {basket.popular && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[var(--lime)] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--leaf-900)]">
                      Most popular
                    </span>
                  )}
                  <img
                    src={basket.image}
                    alt={basket.name}
                    loading="lazy"
                    className="h-20 w-20 rounded-2xl object-cover shadow-sm"
                  />
                  <h3 className={`font-display mt-4 text-xl font-bold ${basket.popular ? 'text-white' : 'text-[var(--leaf-900)]'}`}>
                    {basket.name}
                  </h3>
                  <p className={`mt-1.5 text-[13px] ${basket.popular ? 'text-white/55' : 'text-[var(--ink)]/50'}`}>
                    {basket.description}
                  </p>
                  <div className="mt-5 flex items-baseline gap-1">
                    <span className={`font-display text-3xl font-black ${basket.popular ? 'text-[var(--lime)]' : 'text-[var(--leaf-900)]'}`}>
                      ₹{basket.price}
                    </span>
                    <span className={`text-[12px] ${basket.popular ? 'text-white/40' : 'text-[var(--ink)]/40'}`}>/ week</span>
                  </div>
                  <button
                    onClick={() => {
                      ['tomato', 'potato', 'onion', 'carrot', 'spinach'].forEach(id => {
                        const product = products.find(p => p.id === id);
                        if (!product || !isAvailable(product) || (cart[id] ?? 0) > 0) return;
                        setQuantity(id, defaultQty(product), maxAllowed(product));
                      });
                      onOpenCart();
                    }}
                    className={`mt-6 w-full rounded-full py-3 text-[13px] font-semibold transition ${
                      basket.popular
                        ? 'bg-[var(--lime)] text-[var(--leaf-900)] hover:bg-[#d6ff6f]'
                        : 'bg-[var(--leaf-900)] text-white hover:bg-[var(--leaf-700)]'
                    }`}
                  >
                    Add to basket
                  </button>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Seasonal — hidden on mobile because Season's Fresh Picks already shows it */}
      <section id="seasonal" className="mx-auto hidden max-w-[1240px] scroll-mt-24 px-5 py-16 sm:block sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHead kicker="Right now" title="In season" subtitle="Peak flavour, lowest price of the year." />
          <div className="flex rounded-full border border-[var(--leaf-900)]/10 bg-white p-1">
            {[
              ['all', 'All'],
              ['seasonal', 'Seasonal']
            ].map(([value, label]) => (
              <button
                key={value}
                onClick={() => setSeasonFilter(value as 'all' | 'seasonal')}
                className={`rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition ${
                  seasonFilter === value ? 'bg-[var(--leaf-900)] text-white' : 'text-[var(--ink)]/50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
          {seasonal.map((product, index) => (
            <Reveal key={product.id} delay={index * 0.05} className="h-full min-w-0">
              <ProductCard product={product} />
            </Reveal>
          ))}
        </div>
      </section>

      {/* Why us */}
      <section id="why-us" className="scroll-mt-24 bg-[var(--leaf-900)] py-20 text-white">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-8">
          <Reveal className="max-w-[620px]">
            <span className="inline-flex rounded-full border border-white/12 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--lime)]">
              The promise
            </span>
            <h2 className="font-display mt-4 text-[clamp(1.9rem,4.4vw,3.2rem)] font-black">
              Four guarantees, <span className="text-gradient">no fine print.</span>
            </h2>
          </Reveal>

          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['🕒', 'Doorstep delivery', 'Packed fresh at the shop and sent straight to your door.'],
              ['🌱', 'Picked today', 'Harvested this morning, never cold-stored overnight.'],
              ['⚖️', 'Gram-level quantity', 'Drag to the exact weight — no wasted half-kilos.'],
              ['📦', 'Live stock', 'Stock counts update the moment a crate is packed.']
            ].map(([icon, title, body], index) => (
              <Reveal key={title} delay={index * 0.07}>
                <div className="h-full rounded-[26px] border border-white/10 bg-white/[0.04] p-5 backdrop-blur">
                  <span className="text-2xl">{icon}</span>
                  <h3 className="mt-4 text-[15px] font-bold">{title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-white/45">{body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Reviews */}
      <section id="reviews" className="mx-auto max-w-[1240px] scroll-mt-24 px-4 py-14 sm:px-8 sm:py-16">
        <SectionHead kicker="Neighbourhood" title="What the street says" align="center" />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            { name: 'Meera K.', area: 'Indiranagar', text: 'The spinach still had morning dew on it. My kids noticed the difference before I said anything.', stars: 5 },
            { name: 'Rahul P.', area: 'Domlur', text: 'I order 200 g of ginger and get exactly 200 g. That alone keeps me coming back.', stars: 5 },
            { name: 'Anjali V.', area: 'Koramangala', text: 'Basket arrived packed like a gift, nothing bruised. One-hour delivery is real.', stars: 5 }
          ].map((review, index) => (
            <Reveal key={review.name} delay={index * 0.08}>
              <figure className="flex h-full flex-col rounded-[26px] border border-[var(--leaf-900)]/8 bg-white p-5">
                <div className="flex gap-0.5 text-[var(--gold)]">
                  {Array.from({ length: review.stars }).map((_, star) => (
                    <span key={star}>★</span>
                  ))}
                </div>
                <blockquote className="mt-3 flex-1 text-[14px] leading-relaxed text-[var(--ink)]/70">
                  “{review.text}”
                </blockquote>
                <figcaption className="mt-4 flex items-center gap-2.5 border-t border-[var(--leaf-900)]/8 pt-3">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--cream)] text-[11px] font-bold text-[var(--leaf-900)]">
                    {review.name.charAt(0)}
                  </span>
                  <div>
                    <p className="text-[12px] font-semibold text-[var(--leaf-900)]">{review.name}</p>
                    <p className="text-[10px] uppercase tracking-widest text-[var(--ink)]/35">{review.area}</p>
                  </div>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="mx-auto max-w-[1240px] scroll-mt-24 px-4 pb-20 sm:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-br from-[var(--leaf-700)] to-[var(--leaf-900)] px-4 py-12 text-center text-white sm:px-12 sm:py-14">
            <div className="aurora aurora-c left-[10%] top-[-30%] opacity-30" />
            <div className="relative">
              <h2 className="font-display text-[clamp(1.8rem,4.2vw,3rem)] font-black">
                Talk to a human,
                <br />
                <span className="text-gradient">not a bot.</span>
              </h2>
              <p className="mx-auto mt-4 max-w-[440px] text-[14px] leading-relaxed text-white/50">
                Orders, custom quantities, delivery windows — message the shop directly.
                Open Mon–Sat, 7 am to 8 pm.
              </p>
              <p className="mx-auto mt-3 max-w-[460px] text-[13px] leading-relaxed text-white/65">
                📍 A-95, Shop No. 5, Vijay Nagar, Kartarpur, Gopal Pura Mode, Jaipur, Rajasthan 302006
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <a
                  href={WHATSAPP}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sheen rounded-full bg-[var(--lime)] px-7 py-3.5 text-[13px] font-bold text-[var(--leaf-900)] transition hover:bg-[#d6ff6f]"
                >
                  💬 WhatsApp the shop
                </a>
                <a
                  href="tel:+917610949115"
                  className="rounded-full border border-white/15 bg-white/[0.05] px-7 py-3.5 text-[13px] font-semibold text-white/80 backdrop-blur transition hover:text-white"
                >
                  📞 +91 76109 49115
                </a>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Footer */}
      <Footer />

      <ProductSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        products={products}
        onPick={product => {
          setSearchOpen(false);
          setDetailProduct(product);
        }}
      />
      <ProductDetail
        product={detailProduct}
        open={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        onOpenCart={onOpenCart}
      />

      {/* Mobile sticky basket bar */}
      {cartQty > 0 && (
        <div
          className="fixed inset-x-0 bottom-0 z-[60] flex items-center justify-between gap-3 border-t border-white/10 bg-[var(--leaf-900)] px-4 py-3 text-white shadow-[0_-12px_40px_-24px_rgba(4,18,10,0.9)] md:hidden"
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-white/45">
              {cartQty} {cartQty === 1 ? 'item' : 'items'}
            </p>
            <p className="font-display text-lg font-black text-[var(--lime)]">₹{builderTotal.toFixed(0)}</p>
          </div>
          <button
            onClick={onOpenCart}
            className="rounded-full bg-[var(--lime)] px-5 py-2.5 text-[13px] font-bold text-[var(--leaf-900)]"
          >
            View basket →
          </button>
        </div>
      )}
    </div>
  );
}
