import { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { Product } from '../data/veggies';
import { fetchActiveSeasonal, type Season, type SeasonalCollectionData } from '../lib/contentApi';
import ProductCard from './ProductCard';
import Reveal from './Reveal';

interface Theme {
  label: string;
  emoji: string;
  kicker: string;
  defaultTitle: string;
  bg: string;
  text: string;
  muted: string;
  chip: string;
  accent: string;
}

const THEMES: Record<Season, Theme> = {
  winter: {
    label: 'Winter',
    emoji: '❄️',
    kicker: 'Season’s fresh picks',
    defaultTitle: "Winter's Fresh Picks",
    bg: 'bg-gradient-to-br from-[#e6f2ff] via-[#f6fbff] to-[#d7e9ff]',
    text: 'text-[#0f2f57]',
    muted: 'text-[#27496f]/70',
    chip: 'bg-white/80 text-[#1d4ed8] border-[#93c5fd]/60',
    accent: 'bg-[#1d4ed8] text-white hover:bg-[#1e40af]'
  },
  summer: {
    label: 'Summer',
    emoji: '☀️',
    kicker: 'Season’s fresh picks',
    defaultTitle: "Summer's Fresh Picks",
    bg: 'bg-gradient-to-br from-[#fff5d6] via-[#fffaf0] to-[#ffe2a8]',
    text: 'text-[#5a3608]',
    muted: 'text-[#7a4a10]/70',
    chip: 'bg-white/80 text-[#b45309] border-[#fcd34d]/70',
    accent: 'bg-[#d97706] text-white hover:bg-[#b45309]'
  },
  monsoon: {
    label: 'Monsoon',
    emoji: '🌧️',
    kicker: 'Season’s fresh picks',
    defaultTitle: "Monsoon's Fresh Picks",
    bg: 'bg-gradient-to-br from-[#e1f5e7] via-[#f2faf4] to-[#c8e6d3]',
    text: 'text-[#123c2a]',
    muted: 'text-[#1f5138]/70',
    chip: 'bg-white/80 text-[#15803d] border-[#86efac]/70',
    accent: 'bg-[#15803d] text-white hover:bg-[#166534]'
  },
  spring: {
    label: 'Spring',
    emoji: '🌸',
    kicker: 'Season’s fresh picks',
    defaultTitle: "Spring's Fresh Picks",
    bg: 'bg-gradient-to-br from-[#fdeff5] via-[#f8fbf2] to-[#e3f4db]',
    text: 'text-[#24402a]',
    muted: 'text-[#33553a]/70',
    chip: 'bg-white/80 text-[#be185d] border-[#f9a8d4]/70',
    accent: 'bg-[#be185d] text-white hover:bg-[#9d174d]'
  },
};

/** Low-end devices get fewer particles. */
function isLiteDevice() {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const cores = nav.hardwareConcurrency ?? 8;
  const memory = nav.deviceMemory ?? 8;
  return cores <= 2 || memory <= 2 || Boolean(nav.connection?.saveData);
}

function SeasonBackdrop({ season, lite }: { season: Season; lite: boolean }) {
  const items = useMemo(() => {
    const rand = (seed: number) => {
      const x = Math.sin(seed * 9301 + 49297) * 233280;
      return x - Math.floor(x);
    };
    if (season === 'winter') {
      const count = lite ? 6 : 18;
      const flakes = Array.from({ length: count }, (_, i) => ({
        left: rand(i + 1) * 100,
        size: 8 + rand(i + 31) * 12,
        duration: 9 + rand(i + 67) * 10,
        delay: -rand(i + 101) * 16,
        opacity: 0.5 + rand(i + 131) * 0.4
      }));
      const clouds = [
        { left: '-8%', top: '8%', width: 260, height: 70, duration: 30, opacity: 0.75 },
        { left: '48%', top: '22%', width: 320, height: 84, duration: 38, opacity: 0.55 },
        { left: '18%', top: '62%', width: 220, height: 60, duration: 34, opacity: 0.4 }
      ];
      return { flakes, clouds, dots: [] as { left: number; top: number; size: number; duration: number; delay: number }[] };
    }
    if (season === 'summer') {
      const count = lite ? 4 : 9;
      const dots = Array.from({ length: count }, (_, i) => ({
        left: 6 + rand(i + 5) * 88,
        top: 12 + rand(i + 23) * 70,
        size: 10 + rand(i + 41) * 22,
        duration: 5 + rand(i + 53) * 5,
        delay: -rand(i + 71) * 6
      }));
      return { flakes: [], clouds: [], dots };
    }
    if (season === 'monsoon') {
      const count = lite ? 10 : 28;
      const drops = Array.from({ length: count }, (_, i) => ({
        left: rand(i + 11) * 100,
        height: 12 + rand(i + 37) * 16,
        duration: 0.75 + rand(i + 59) * 0.8,
        delay: -rand(i + 83) * 2
      }));
      const clouds = [
        { left: '-6%', top: '4%', width: 300, height: 82, duration: 32, opacity: 0.55 },
        { left: '52%', top: '16%', width: 340, height: 92, duration: 40, opacity: 0.45 },
        { left: '20%', top: '58%', width: 240, height: 66, duration: 36, opacity: 0.35 }
      ];
      return { flakes: [] as { left: number; size: number; duration: number; delay: number; opacity: number }[], clouds, dots: [], drops };
    }
    // spring
    const count = lite ? 6 : 16;
    const petals = Array.from({ length: count }, (_, i) => ({
      left: rand(i + 3) * 100,
      size: 7 + rand(i + 29) * 7,
      duration: 8 + rand(i + 61) * 7,
      delay: -rand(i + 97) * 15,
      color: ['#f9a8d4', '#fbcfe8', '#ffffff', '#bbf7d0'][i % 4]
    }));
    return { flakes: [] as { left: number; size: number; duration: number; delay: number; opacity: number }[], clouds: [], dots: [], drops: [], petals };
  }, [season, lite]);

  return (
    <div className="season-layer" aria-hidden="true">
      {season === 'winter' && (
        <>
          {items.clouds.map((cloud, i) => (
            <span
              key={`cloud-${i}`}
              className="season-cloud"
              style={{ left: cloud.left, top: cloud.top, width: cloud.width, height: cloud.height, opacity: cloud.opacity, animationDuration: `${cloud.duration}s` }}
            />
          ))}
          {items.flakes.map((flake, i) => (
            <span
              key={`flake-${i}`}
              className="season-snowflake"
              style={{ left: `${flake.left}%`, fontSize: `${flake.size}px`, opacity: flake.opacity, animationDuration: `${flake.duration}s`, animationDelay: `${flake.delay}s` }}
            >
              ❄
            </span>
          ))}
        </>
      )}

      {season === 'summer' && (
        <>
          <span className="season-sun" style={{ width: 340, height: 340, right: '-90px', top: '-110px' }} />
          <span className="season-sun" style={{ width: 220, height: 220, left: '-70px', bottom: '-90px', opacity: 0.45 }} />
          {items.dots.map((dot, i) => (
            <span
              key={`dot-${i}`}
              className="season-float"
              style={{
                left: `${dot.left}%`,
                top: `${dot.top}%`,
                width: dot.size,
                height: dot.size,
                background: 'radial-gradient(circle, rgba(255,214,102,0.85), rgba(255,214,102,0) 70%)',
                animationDuration: `${dot.duration}s`,
                animationDelay: `${dot.delay}s`
              }}
            />
          ))}
        </>
      )}

      {season === 'monsoon' && (
        <>
          {items.clouds.map((cloud, i) => (
            <span
              key={`cloud-${i}`}
              className="season-cloud"
              style={{
                left: cloud.left,
                top: cloud.top,
                width: cloud.width,
                height: cloud.height,
                opacity: cloud.opacity,
                animationDuration: `${cloud.duration}s`,
                background: 'radial-gradient(closest-side, rgba(100,116,139,0.5), rgba(100,116,139,0))'
              }}
            />
          ))}
          {(items.drops ?? []).map((drop, i) => (
            <span
              key={`rain-${i}`}
              className="season-rain"
              style={{ left: `${drop.left}%`, height: drop.height, animationDuration: `${drop.duration}s`, animationDelay: `${drop.delay}s` }}
            />
          ))}
        </>
      )}

      {season === 'spring' && (
        <>
          {(items.petals ?? []).map((petal, i) => (
            <span
              key={`petal-${i}`}
              className="season-petal"
              style={{
                left: `${petal.left}%`,
                width: petal.size,
                height: petal.size * 0.8,
                background: petal.color,
                animationDuration: `${petal.duration}s`,
                animationDelay: `${petal.delay}s`
              }}
            />
          ))}
        </>
      )}
    </div>
  );
}

export function SeasonalShowcase({
  collection,
  products,
  preview = false
}: {
  collection: SeasonalCollectionData;
  products: Product[];
  preview?: boolean;
}) {
  const reduced = useReducedMotion();
  const lite = useMemo(isLiteDevice, []);
  const theme = THEMES[collection.season] ?? THEMES.winter;
  const showAnimation = collection.animationEnabled;
  const title = collection.title || theme.defaultTitle;
  const visible = products.slice(0, 8);
  const banner = collection.bannerImage || visible[0]?.image || '/produce/pumpkin.jpg';

  return (
    <section
      id={preview ? undefined : 'seasonal-picks'}
      className={`relative isolate overflow-hidden py-10 sm:py-16 ${theme.bg} ${theme.text} ${preview ? 'rounded-[28px]' : ''}`}
      aria-label={title}
    >
      {showAnimation && <SeasonBackdrop season={collection.season} lite={lite} />}

      <div className="relative z-10 mx-auto max-w-[1240px] px-4 sm:px-8">
        <div className="grid items-center gap-6 sm:gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <Reveal>
            <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.22em] ${theme.chip}`}>
              {theme.emoji} {theme.label} · {theme.kicker}
            </span>
            <h2 className="font-display mt-4 text-[clamp(1.9rem,4.4vw,3.1rem)] font-black leading-[1.02]">
              {title}
            </h2>
            {collection.headline && (
              <p className={`font-display mt-3 text-[clamp(1.05rem,2vw,1.35rem)] font-bold ${theme.muted}`}>
                {collection.headline}
              </p>
            )}
            {collection.description && (
              <p className={`mt-3 max-w-[560px] text-[14px] leading-relaxed sm:text-[15px] ${theme.muted}`}>
                {collection.description}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {collection.discountPercent > 0 && (
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12px] font-bold ${theme.chip}`}>
                  🏷️ {collection.discountPercent}% off on seasonal picks
                </span>
              )}
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="relative overflow-hidden rounded-[32px] border border-white/60 bg-white/40 shadow-[0_30px_70px_-40px_rgba(4,18,10,0.5)] backdrop-blur">
              <img
                src={banner}
                alt={`${theme.label} seasonal picks banner`}
                loading="lazy"
                decoding="async"
                className="h-[170px] w-full object-cover sm:h-[280px]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3 text-white">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-white/70">Season special</p>
                  <p className="font-display text-lg font-black leading-tight sm:text-xl">{collection.headline || title}</p>
                </div>
                <span className="shrink-0 text-3xl drop-shadow">{theme.emoji}</span>
              </div>
            </div>
          </Reveal>
        </div>

        {visible.length > 0 ? (
          <div className="mt-8 grid grid-cols-2 items-stretch gap-2.5 sm:mt-10 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-4">
            {visible.map((product, index) => (
              <Reveal key={product.id} delay={index * 0.04} className="h-full min-w-0">
                <ProductCard product={product} compact />
              </Reveal>
            ))}
          </div>
        ) : (
          <p className={`mt-10 rounded-2xl border border-white/60 bg-white/60 px-4 py-6 text-center text-[13px] ${theme.muted}`}>
            No products are added to this seasonal pick yet. Please check back soon.
          </p>
        )}
      </div>
    </section>
  );
}

export default function SeasonalSection({ products }: { products: Product[] }) {
  const [collection, setCollection] = useState<SeasonalCollectionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    fetchActiveSeasonal()
      .then(data => {
        if (alive) setCollection(data);
      })
      .catch(err => {
        if (alive) setError(err instanceof Error ? err.message : 'Could not load seasonal picks');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [reload]);

  if (loading) {
    return (
      <section id="seasonal-picks" className="mx-auto max-w-[1240px] px-4 py-10 sm:px-8">
        <div className="h-56 animate-pulse rounded-[32px] bg-[var(--cream)]" aria-label="Loading seasonal picks" />
      </section>
    );
  }

  if (error) {
    return (
      <section id="seasonal-picks" className="mx-auto max-w-[1240px] px-4 py-10 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-amber-200 bg-amber-50 px-4 py-4 text-[13px] text-amber-800">
          <span>Seasonal picks could not load right now.</span>
          <button type="button" onClick={() => setReload(n => n + 1)} className="rounded-full bg-amber-800 px-4 py-2 text-[12px] font-semibold text-white">
            Try again
          </button>
        </div>
      </section>
    );
  }

  if (!collection) return null;

  // Use live catalog products for the collection; fall back to the server's resolved list.
  const byId = new Map(products.map(p => [p.id, p]));
  const resolved = collection.productIds
    .map(id => byId.get(id))
    .filter((p): p is Product => Boolean(p));
  const list = resolved.length > 0 ? resolved : (collection.products ?? []);

  return <SeasonalShowcase collection={collection} products={list} />;
}
