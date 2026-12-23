import { useRef, useState, useEffect } from 'react';
import {
  motion,
  useScroll,
  useTransform,
  useMotionValue,
  useSpring,
  useReducedMotion,
  type MotionValue
} from 'framer-motion';
import { FALLBACK_PRODUCTS } from '../data/veggies';

const DISPLAY = "'Poppins', system-ui, sans-serif";

/* ------------------------------------------------------------------ */
/*  Small building blocks                                              */
/* ------------------------------------------------------------------ */

function MagneticButton({
  children,
  onClick,
  className = ''
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 18 });
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 18 });
  const reduced = useReducedMotion();

  return (
    <motion.button
      ref={ref}
      onClick={onClick}
      style={{ x, y }}
      onPointerMove={event => {
        if (reduced || !ref.current) return;
        const rect = ref.current.getBoundingClientRect();
        x.set((event.clientX - (rect.left + rect.width / 2)) * 0.18);
        y.set((event.clientY - (rect.top + rect.height / 2)) * 0.3);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
      whileTap={{ scale: 0.97 }}
      className={`sheen relative inline-flex items-center justify-center gap-2 rounded-full px-8 py-4 text-[15px] font-semibold transition-colors ${className}`}
    >
      {children}
    </motion.button>
  );
}

function WordReveal({ text, delay = 0, className = '' }: { text: string; delay?: number; className?: string }) {
  const words = text.split(' ');
  return (
    <span className={`inline-flex flex-wrap ${className}`}>
      {words.map((word, index) => (
        <span key={`${word}-${index}`} className="relative mr-[0.22em] inline-block overflow-hidden pb-[0.06em]">
          <motion.span
            className="inline-block"
            initial={{ y: '110%', rotate: 6 }}
            animate={{ y: '0%', rotate: 0 }}
            transition={{ duration: 0.9, delay: delay + index * 0.07, ease: [0.19, 1, 0.22, 1] }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Hero                                                               */
/* ------------------------------------------------------------------ */

export interface HeroProps {
  onShop: () => void;
  cartCount?: number;
  onOpenCart?: () => void;
  onAccount?: () => void;
  userName?: string;
  apiStatus?: 'live' | 'fallback';
}

export default function CinematicHero({
  onShop,
  cartCount = 0,
  onOpenCart,
  onAccount,
  userName,
  apiStatus = 'fallback'
}: HeroProps) {
  const heroRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const textY = useTransform(scrollYProgress, [0, 1], ['0%', '-24%']);
  const textOpacity = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
  const stageScale = useTransform(scrollYProgress, [0, 1], [1, 1.12]);
  const stageY = useTransform(scrollYProgress, [0, 1], ['0%', '12%']);
  const glowOpacity = useTransform(scrollYProgress, [0, 0.6], [0.9, 0.25]);

  const rotX = useSpring(useMotionValue(0), { stiffness: 120, damping: 16 });
  const rotY = useSpring(useMotionValue(0), { stiffness: 120, damping: 16 });
  const [pointer, setPointer] = useState({ x: 50, y: 40 });

  const floating = FALLBACK_PRODUCTS.slice(0, 7);

  const handleSceneMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reduced || !tiltRef.current) return;
    const rect = tiltRef.current.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    setPointer({ x: px * 100, y: py * 100 });
    rotY.set((px - 0.5) * 16);
    rotX.set(-(py - 0.5) * 14);
  };

  const resetTilt = () => {
    rotX.set(0);
    rotY.set(0);
  };

  return (
    <section
      ref={heroRef}
      className="stage grain relative isolate min-h-[100svh] w-full overflow-hidden text-white"
      aria-label="Bagwan Sabji Bhandaar introduction"
    >
      {/* Aurora + grid */}
      <motion.div style={{ opacity: glowOpacity }} className="pointer-events-none absolute inset-0">
        <div className="aurora aurora-a -left-[10%] top-[-12%]" />
        <div className="aurora aurora-b right-[-12%] top-[6%]" />
        <div className="aurora aurora-c left-[28%] bottom-[-18%]" />
      </motion.div>
      <div className="grid-lines pointer-events-none absolute inset-0 opacity-70" />

      {/* Top bar */}
      <header className="relative z-40 flex items-center justify-between px-5 py-5 sm:px-8">
        <div className="flex items-center gap-3 sm:gap-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white p-1.5 shadow-[0_10px_30px_-10px_rgba(200,247,81,0.8)] sm:h-20 sm:w-20">
            <img src="/brand/logo.webp" alt="Bagwan Sabji Bhandaar logo" className="h-full w-full object-contain" />
          </span>
          <div className="leading-none">
            <p className="font-display text-[18px] font-bold tracking-tight sm:text-[22px]">Bagwan Sabji Bhandaar</p>
            <p className="mt-1.5 text-[10px] uppercase tracking-[0.24em] text-white/40 sm:text-[11px]">Fresh Sabzi, Seedha Aapke Ghar</p>
          </div>
        </div>

        <nav className="hidden items-center gap-7 text-[13px] font-medium text-white/60 md:flex">
          {[
            ['Shop', '#shop'],
            ['Baskets', '#baskets'],
            ['Seasonal', '#seasonal'],
            ['Why us', '#why-us'],
            ['About us', '#/about'],
            ['Contact', '#contact']
          ].map(([label, href]) => (
            <a key={label} href={href} className="transition-colors hover:text-[var(--lime)]">
              {label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-white/60 sm:inline-flex">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                apiStatus === 'live' ? 'bg-[var(--lime)]' : 'bg-amber-400'
              }`}
            />
            {apiStatus === 'live' ? 'Live stock' : 'Offline mode'}
          </span>
          <button
            onClick={onAccount}
            className="flex h-10 items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3 text-[12px] font-semibold text-white/80 backdrop-blur transition hover:bg-white/[0.12]"
            aria-label={userName ? 'Open your account' : 'Sign in'}
          >
            <span className="grid h-6 w-6 place-items-center rounded-full bg-[var(--lime)] text-[11px] font-bold text-[var(--leaf-900)]">
              {userName ? userName.trim().charAt(0).toUpperCase() : '👤'}
            </span>
            <span className="hidden sm:inline">{userName ? userName.split(' ')[0] : 'Sign in'}</span>
          </button>
          <button
            onClick={onOpenCart}
            className="relative grid h-10 w-10 place-items-center rounded-full border border-white/12 bg-white/[0.06] text-base backdrop-blur transition hover:bg-white/[0.12]"
            aria-label="Open cart"
          >
            🛒
            {cartCount > 0 && (
              <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--lime)] px-1 text-[10px] font-bold text-[var(--leaf-900)]">
                {cartCount % 1 === 0 ? cartCount : cartCount.toFixed(2)}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Two-column stage */}
      <div className="relative z-30 mx-auto grid w-full max-w-[1240px] items-center gap-10 px-5 pb-16 pt-8 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-6 lg:pb-24 lg:pt-6">
        {/* Copy */}
        <motion.div style={{ y: textY, opacity: textOpacity }} className="max-w-[620px]">
          <motion.span
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.7 }}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--lime)]/25 bg-[var(--lime)]/[0.08] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--lime)]"
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--lime)]" />
            Fresh Sabzi, Seedha Aapke Ghar
          </motion.span>

          <h1
            className="font-display mt-6 text-[clamp(2.9rem,7.6vw,5.6rem)] font-black text-white"
            style={{ fontFamily: DISPLAY }}
          >
            <WordReveal text="Freshness," delay={0.25} />
            <span className="block">
              <WordReveal text="engineered." delay={0.42} className="text-gradient" />
            </span>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7, duration: 0.8 }}
            className="mt-6 max-w-[460px] text-[15px] leading-relaxed text-white/62 sm:text-base"
          >
            Handpicked vegetables from growers within 2 km — weighed to the gram, packed at dawn,
            and at your door before the kettle boils.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.85, duration: 0.8 }}
            className="mt-9 flex flex-wrap items-center gap-3"
          >
            <MagneticButton
              onClick={onShop}
              className="bg-[var(--lime)] text-[var(--leaf-900)] shadow-[0_22px_60px_-20px_rgba(200,247,81,0.9)] hover:bg-[#d6ff6f]"
            >
              Start shopping
              <span aria-hidden className="text-lg leading-none">→</span>
            </MagneticButton>
            <button
              onClick={onShop}
              className="rounded-full border border-white/15 bg-white/[0.04] px-6 py-4 text-[14px] font-semibold text-white/80 backdrop-blur transition hover:border-white/30 hover:text-white"
            >
              Skip the intro
            </button>
          </motion.div>

          <motion.dl
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.05, duration: 0.9 }}
            className="mt-12 grid max-w-[440px] grid-cols-3 gap-4 border-t border-white/10 pt-6"
          >
            {[
              ['4:30', 'Harvest time'],
              ['2 km', 'Delivery area'],
              ['1 hr', 'Door to door']
            ].map(([value, label]) => (
              <div key={label}>
                <dt className="font-display text-2xl font-bold text-white">{value}</dt>
                <dd className="mt-1 text-[11px] uppercase tracking-[0.16em] text-white/35">{label}</dd>
              </div>
            ))}
          </motion.dl>
        </motion.div>

        {/* 3D tilt stage */}
        <motion.div style={{ scale: stageScale, y: stageY }} className="relative mx-auto w-full max-w-[520px]">
          <motion.div
            ref={tiltRef}
            onPointerMove={handleSceneMove}
            onPointerLeave={resetTilt}
            style={{ rotateX: rotX, rotateY: rotY, transformPerspective: 1100 }}
            initial={{ opacity: 0, y: 40, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.3, duration: 1.1, ease: [0.19, 1, 0.22, 1] }}
            className="glass-panel relative aspect-[5/5] rounded-[36px] p-6"
          >
            {/* spotlight follows pointer */}
            <div
              className="pointer-events-none absolute inset-0 rounded-[36px] opacity-70 transition-opacity"
              style={{
                background: `radial-gradient(420px circle at ${pointer.x}% ${pointer.y}%, rgba(200,247,81,0.16), transparent 60%)`
              }}
            />

            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-white/40">
              <span>Today’s crate</span>
              <span className="flex items-center gap-1.5 text-[var(--lime)]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--lime)]" /> live
              </span>
            </div>

            {/* Basket core */}
            <motion.div
              animate={reduced ? {} : { y: [0, -12, 0] }}
              transition={{ repeat: Infinity, duration: 6, ease: 'easeInOut' }}
              className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
              style={{ translateZ: 60 }}
            >
              <div className="relative h-[190px] w-[210px] sm:h-[220px] sm:w-[250px]">
                <div className="absolute inset-x-4 bottom-0 h-4 rounded-full bg-black/40 blur-xl" />
                <div className="absolute inset-0 overflow-hidden rounded-[26px] border border-white/25 bg-gradient-to-b from-[#1E4A2B] to-[#0A2415] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_40px_80px_-30px_rgba(0,0,0,0.9)]">
                  <div className="absolute inset-x-6 top-0 h-3 bg-[var(--lime)]/30" />
                  {[0, 1, 2, 3, 4, 5].map(row => (
                    <div
                      key={row}
                      className="absolute inset-x-3 h-px bg-white/10"
                      style={{ top: `${24 + row * 26}px` }}
                    />
                  ))}
                  <div className="absolute left-1/2 top-3 h-6 w-24 -translate-x-1/2 rounded-t-full border-2 border-[var(--lime)]/50" />
                </div>
                <div className="absolute inset-0 grid place-items-center text-[64px] drop-shadow-[0_18px_24px_rgba(0,0,0,0.55)]">
                  🧺
                </div>
              </div>
            </motion.div>

            {/* Orbiting produce */}
            {floating.map((product, index) => {
              const angle = (index / floating.length) * Math.PI * 2;
              const radius = 40;
              const left = 50 + Math.cos(angle) * radius;
              const top = 50 + Math.sin(angle) * radius * 0.86;
              return (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 1, scale: 1, y: reduced ? 0 : [0, -10, 0] }}
                  transition={{
                    opacity: { delay: 0.6 + index * 0.08, duration: 0.6 },
                    scale: { delay: 0.6 + index * 0.08, duration: 0.6, ease: [0.19, 1, 0.22, 1] },
                    y: { repeat: Infinity, duration: 4.5 + index * 0.4, ease: 'easeInOut', delay: index * 0.2 }
                  }}
                  className="absolute z-20"
                  style={{ left: `${left}%`, top: `${top}%`, translate: '-50% -50%', translateZ: 110 }}
                >
                  <div
                    className="grid h-12 w-12 place-items-center rounded-2xl border border-white/25 text-xl shadow-[0_18px_36px_-16px_rgba(0,0,0,0.9)] backdrop-blur-md sm:h-14 sm:w-14 sm:text-2xl"
                    style={{ background: `linear-gradient(150deg, ${product.color}cc, ${product.color}55)` }}
                    title={`${product.name} · ₹${product.price}/kg`}
                  >
                    {product.emoji}
                  </div>
                </motion.div>
              );
            })}

            {/* Price chip */}
            <motion.div
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 1, duration: 0.7 }}
              className="absolute bottom-5 left-1/2 z-30 w-[calc(100%-3rem)] -translate-x-1/2 rounded-2xl border border-white/12 bg-black/35 px-4 py-3 backdrop-blur-xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">Crate value</p>
                  <p className="font-display text-xl font-bold text-white">₹248</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-white/40">Weighed</p>
                  <p className="font-display text-xl font-bold text-[var(--lime)]">2.40 kg</p>
                </div>
              </div>
            </motion.div>
          </motion.div>

          {/* Floating badge */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8, rotate: -8 }}
            animate={{ opacity: 1, scale: 1, rotate: -4 }}
            transition={{ delay: 1.15, duration: 0.8, ease: [0.19, 1, 0.22, 1] }}
            className="absolute -right-2 top-6 z-40 rounded-2xl border border-[var(--lime)]/30 bg-[var(--leaf-800)]/85 px-3.5 py-2.5 text-[11px] font-semibold text-[var(--lime)] shadow-2xl backdrop-blur"
          >
            100% same-day
          </motion.div>
        </motion.div>
      </div>

      {/* Scroll cue */}
      <div className="relative z-30 mx-auto flex max-w-[1240px] items-end justify-between px-5 pb-6 sm:px-8">
        <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.3em] text-white/35">
          <span className="scroll-line" />
          Scroll
        </div>
        <p className="hidden text-[10px] uppercase tracking-[0.3em] text-white/25 sm:block">
          Built for the 2 km neighbourhood
        </p>
      </div>

      {/* Marquee */}
      <div className="marquee relative z-30 overflow-hidden border-y border-white/10 bg-white/[0.03] py-3">
        <div className="marquee-track">
          {[0, 1].map(copy => (
            <div key={copy} className="flex shrink-0 items-center">
              {FALLBACK_PRODUCTS.map(product => (
                <span
                  key={`${copy}-${product.id}`}
                  className="flex items-center gap-2 whitespace-nowrap px-5 text-[11px] font-medium uppercase tracking-[0.24em] text-white/45"
                >
                  <span className="text-sm">{product.emoji}</span>
                  {product.name}
                  <span className="text-[var(--lime)]/70">₹{product.price}</span>
                  <span className="text-white/15">/</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Pinned four-chapter story                                          */
/* ------------------------------------------------------------------ */

const CHAPTERS = [
  {
    kicker: '01 — Harvest',
    title: 'Picked before sunrise',
    body: 'Growers within 2 km cut, weigh and crate the morning’s vegetables while the city is still dark.',
    emoji: '🌅',
    tint: '#C8F751'
  },
  {
    kicker: '02 — Weigh',
    title: 'Every gram accounted for',
    body: 'No fixed packs. Drag to the exact quantity you need — 200 g of ginger is a real order here.',
    emoji: '⚖️',
    tint: '#F4A340'
  },
  {
    kicker: '03 — Pack',
    title: 'Crated, chilled, sealed',
    body: 'Insulated crates keep leaf, root and fruit separated so nothing bruises on the way.',
    emoji: '🧺',
    tint: '#8BE0FF'
  },
  {
    kicker: '04 — Arrive',
    title: 'At your door in an hour',
    body: 'Within 2 km. Track the crate live and know exactly when to open the door.',
    emoji: '🚪',
    tint: '#C8F751'
  }
];

function Chapter({
  chapter,
  index,
  progress
}: {
  chapter: (typeof CHAPTERS)[number];
  index: number;
  progress: MotionValue<number>;
}) {
  const segment = 1 / CHAPTERS.length;
  const start = index * segment;
  const peak = start + segment * 0.5;

  const opacity = useTransform(progress, [start - 0.06, peak - 0.04, start + segment, start + segment + 0.08], [0, 1, 1, 0]);
  const y = useTransform(progress, [start, start + segment], [60, -60]);
  const scale = useTransform(progress, [start, peak, start + segment], [0.94, 1, 0.96]);

  return (
    <motion.div
      style={{ opacity, y, scale }}
      className="pointer-events-none absolute inset-0 flex items-center justify-center px-6"
    >
      <div className="grid w-full max-w-[1060px] items-center gap-8 md:grid-cols-2">
        <div>
          <span
            className="inline-block rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.26em]"
            style={{ color: chapter.tint, borderColor: `${chapter.tint}44`, background: `${chapter.tint}10` }}
          >
            {chapter.kicker}
          </span>
          <h3 className="font-display mt-5 text-[clamp(2rem,4.6vw,3.6rem)] font-black leading-[0.98] text-white">
            {chapter.title}
          </h3>
          <p className="mt-5 max-w-[420px] text-[15px] leading-relaxed text-white/55">{chapter.body}</p>
        </div>
        <div className="relative mx-auto aspect-square w-full max-w-[360px]">
          <div
            className="absolute inset-0 rounded-[38px] border border-white/12 backdrop-blur-xl"
            style={{ background: `radial-gradient(circle at 30% 20%, ${chapter.tint}26, rgba(255,255,255,0.03))` }}
          />
          <div className="absolute inset-6 rounded-[28px] border border-white/8" />
          <div className="grid h-full place-items-center text-[86px] drop-shadow-[0_24px_40px_rgba(0,0,0,0.6)]">
            {chapter.emoji}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function StoryScene({ onShop }: { onShop: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const railHeight = useTransform(scrollYProgress, [0, 1], ['0%', '100%']);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const unsubscribe = scrollYProgress.on('change', value => {
      setActive(Math.min(CHAPTERS.length - 1, Math.floor(value * CHAPTERS.length)));
    });
    return unsubscribe;
  }, [scrollYProgress]);

  return (
    <div ref={ref} className="stage relative" style={{ height: '420vh' }}>
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div className="aurora aurora-b left-[-14%] top-[12%] opacity-40" />
        <div className="grain absolute inset-0" />

        {CHAPTERS.map((chapter, index) => (
          <Chapter key={chapter.kicker} chapter={chapter} index={index} progress={scrollYProgress} />
        ))}

        {/* Progress rail */}
        <div className="absolute left-6 top-1/2 hidden h-[180px] w-px -translate-y-1/2 bg-white/10 md:block">
          <motion.div style={{ height: railHeight }} className="w-px bg-[var(--lime)]" />
        </div>

        <div className="absolute bottom-10 left-0 right-0 flex flex-col items-center gap-4 px-6">
          <div className="flex gap-1.5">
            {CHAPTERS.map((chapter, index) => (
              <span
                key={chapter.kicker}
                className={`h-1 rounded-full transition-all duration-500 ${
                  index === active ? 'w-8 bg-[var(--lime)]' : 'w-2 bg-white/20'
                }`}
              />
            ))}
          </div>
          <button
            onClick={onShop}
            className="rounded-full border border-white/15 bg-white/[0.05] px-6 py-2.5 text-[12px] font-semibold text-white/70 backdrop-blur transition hover:text-white"
          >
            Skip the story →
          </button>
        </div>
      </div>
    </div>
  );
}
