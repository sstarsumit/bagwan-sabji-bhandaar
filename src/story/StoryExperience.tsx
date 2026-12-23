import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import Basket3D from './Basket3D';
import { BasketFallback } from './Basket3D';
import { Leaf, MarketScene, DeliveryScene, KitchenScene } from './Art';
import { useStoryTimeline } from './useStoryTimeline';
import './story.css';

const LEAVES = [
  { left: '8%', top: '18%', size: 46, tone: '#4C9A63', rotate: -18, opacity: 0.5 },
  { left: '20%', top: '62%', size: 30, tone: '#3E8C3A', rotate: 24, opacity: 0.35 },
  { left: '33%', top: '10%', size: 26, tone: '#6FBF7F', rotate: 8, opacity: 0.4 },
  { left: '68%', top: '14%', size: 34, tone: '#4C9A63', rotate: 32, opacity: 0.4 },
  { left: '84%', top: '34%', size: 52, tone: '#3E8C3A', rotate: -12, opacity: 0.5 },
  { left: '76%', top: '70%', size: 28, tone: '#6FBF7F', rotate: 16, opacity: 0.3 },
  { left: '12%', top: '84%', size: 24, tone: '#5CAB71', rotate: -30, opacity: 0.3 },
  { left: '92%', top: '76%', size: 22, tone: '#4C9A63', rotate: 40, opacity: 0.28 }
];

const CAPTIONS = ['Picked with care.', 'Freshness you can see.', 'Quality you can trust.'];

interface Props {
  onStartShopping: () => void;
}

export default function StoryExperience({ onStartShopping }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion() ?? false;
  const [scene, setScene] = useState(0);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window === 'undefined' ? false : window.matchMedia('(max-width: 767px)').matches
  );
  const [showSkip, setShowSkip] = useState(true);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  // The skip control is only useful while the story is on screen.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      entries => setShowSkip(entries[0]?.isIntersecting ?? false),
      { threshold: 0 }
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const handleScene = useCallback((index: number) => setScene(index), []);

  useStoryTimeline({ rootRef, reduced, onSceneChange: handleScene, enabled: !isMobile });

  // Mobile: one clean, fast hero instead of a 10-screen scroll story.
  if (isMobile) {
    return (
      <section className="relative isolate overflow-hidden bg-gradient-to-b from-[#fffdf6] via-[#fbf2dc] to-[#f5e7cc] px-5 pb-6 pt-5 text-center text-[var(--leaf-900)]">
        <div className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full bg-[#f6dfae]/60 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -right-16 top-24 h-52 w-52 rounded-full bg-[#cfe6b8]/60 blur-3xl" aria-hidden />

        <div className="relative z-10 mx-auto flex max-w-[420px] flex-col items-center">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[var(--leaf-900)]/8 bg-white/75 py-1.5 pl-1.5 pr-4 shadow-[0_16px_40px_-28px_rgba(4,18,10,0.55)] backdrop-blur">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-white p-1 shadow-sm ring-1 ring-[var(--leaf-900)]/6">
              <img src="/brand/logo.webp" alt="Bagwan Sabji Bhandaar" className="h-full w-full object-contain" />
            </span>
            <span className="text-left leading-tight">
              <span className="font-display block text-[13px] font-bold tracking-tight">Bagwan Sabji Bhandaar</span>
              <span className="mt-0.5 block text-[8.5px] uppercase tracking-[0.14em] text-[var(--ink)]/45">
                Fresh Sabzi, Seedha Aapke Ghar
              </span>
            </span>
          </div>

          <p className="mt-4 inline-flex items-center gap-2 text-[9.5px] font-bold uppercase tracking-[0.22em] text-[var(--leaf-500)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--leaf-400)]" aria-hidden />
            25+ years · Neighbourhood shop
          </p>

          <h1 className="font-display mt-2.5 text-[clamp(2.3rem,11.5vw,3.2rem)] font-black leading-[0.92]">
            Freshness
            <br />
            <span className="story-line--accent">begins here.</span>
          </h1>

          <p className="mt-3 max-w-[300px] text-[13.5px] leading-relaxed text-[var(--ink)]/60">
            Har Din Ki Taazgi, Ab Aapke Darwaze Par.
          </p>

          <button
            type="button"
            onClick={onStartShopping}
            className="mt-5 inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-[var(--leaf-900)] px-8 text-[13px] font-extrabold uppercase tracking-[0.12em] text-[var(--lime)] shadow-[0_26px_60px_-26px_rgba(4,18,10,0.8)] active:scale-[0.98]"
          >
            Start shopping <span aria-hidden>→</span>
          </button>

          <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {['🌿 Picked today', '⚖️ Weigh to the gram', '🚚 Same-day delivery'].map(chip => (
              <span
                key={chip}
                className="rounded-full border border-[var(--leaf-900)]/8 bg-white/80 px-2.5 py-1 text-[10.5px] font-semibold text-[var(--ink)]/65"
              >
                {chip}
              </span>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <div ref={rootRef} className="story" data-story>
      {showSkip && (
        <button type="button" className="story-skip" onClick={onStartShopping}>
          Skip intro <span aria-hidden>→</span>
        </button>
      )}

      {/* Scene progress rail */}
      <div className="story-rail" aria-hidden>
        {Array.from({ length: 6 }).map((_, index) => (
          <span key={index} className={index === scene ? 'is-active' : ''} />
        ))}
      </div>

      {/* ---------------------------------------------------------------- */}
      {/*  SCENE 1 — the empty basket  +  SCENE 2 — vegetables arrive       */}
      {/* ---------------------------------------------------------------- */}
      <section data-scene="basket" className="story-scene story-scene--basket">
        <div className="story-stage">
          <div className="story-sky" aria-hidden />
          <div className="story-glow" aria-hidden />

          <div className="story-canvas-slot">
            <Basket3D veggieCount={isMobile ? 5 : 9} />
          </div>

          <div className="story-leaves" aria-hidden>
            {LEAVES.map((leaf, index) => (
              <span
                key={index}
                data-leaf
                className="story-leaf"
                style={{
                  left: leaf.left,
                  top: leaf.top,
                  width: leaf.size,
                  height: leaf.size,
                  opacity: leaf.opacity,
                  transform: `rotate(${leaf.rotate}deg)`
                }}
              >
                <Leaf tone={leaf.tone} className="h-full w-full" />
              </span>
            ))}
          </div>

          <div data-hero-copy className="story-hero">
            <div data-brand-mark className="story-brand">
              <span className="story-brand-tile">
                <img src="/brand/logo.webp" alt="Bagwan Sabji Bhandaar" />
              </span>
              <span className="story-brand-text">
                <span className="story-brand-name">Bagwan Sabji Bhandaar</span>
                <span className="story-brand-tag">From our fresh market to your home</span>
              </span>
            </div>

            <p data-hero-eyebrow className="story-eyebrow">
              <span />A 25-year-old neighbourhood shop
            </p>

            <h1 className="story-title">
              <span className="story-line-mask">
                <span data-hero-line className="story-line">Freshness</span>
              </span>
              <span className="story-line-mask">
                <span data-hero-line className="story-line story-line--accent">begins here.</span>
              </span>
            </h1>

            <p data-hero-sub className="story-sub">
              Har Din Ki Taazgi, Ab Aapke Darwaze Par.
            </p>
          </div>

          <div className="story-captions" aria-live="off">
            {CAPTIONS.map((caption, index) => (
              <p key={caption} data-caption className={index === 0 ? 'is-current' : ''}>
                {caption}
              </p>
            ))}
          </div>

          <div data-scroll-cue className="story-cue">
            <span className="story-cue-line" aria-hidden />
            Scroll to explore
          </div>

          <div className="story-meter" aria-hidden>
            <span data-fill-meter />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  SCENE 3 — our local vegetable market                             */}
      {/* ---------------------------------------------------------------- */}
      <section data-scene="market" className="story-scene">
        <div className="story-stage story-stage--split">
          <div className="story-split">
            <div className="story-art-col">
              <div data-market-art className="story-art-frame">
                <MarketScene className="story-art" />
              </div>
            </div>

            <div data-market-copy className="story-copy">
              <span className="story-kicker">Scene 03 · The market</span>
              <h2 className="story-h2">
                Your neighbourhood’s
                <br />
                <span className="story-accent">trusted sabzi wala.</span>
              </h2>
              <p className="story-body">Local shop. Personal care. Fresh quality.</p>

              <ul className="story-chips">
                {[
                  ['🧺', 'Hand-picked crates'],
                  ['⚖️', 'Weighed in front of you'],
                  ['🌤️', 'Morning-fresh stock']
                ].map(([icon, label]) => (
                  <li key={label} data-market-chip className="story-chip">
                    <span aria-hidden>{icon}</span>
                    {label}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  SCENE 4 — the delivery journey                                   */}
      {/* ---------------------------------------------------------------- */}
      <section data-scene="delivery" className="story-scene">
        <div className="story-stage story-stage--split">
          <div className="story-split story-split--reverse">
            <div data-delivery-copy className="story-copy">
              <span className="story-kicker">Scene 04 · On the road</span>
              <h2 className="story-h2">
                Freshness is
                <br />
                <span className="story-accent">on its way.</span>
              </h2>
              <p className="story-body">
                Packed, weighed and sent from the same shop — no warehouse, no middleman.
              </p>

              <div data-delivery-badge className="story-badge">
                <span aria-hidden>🛵</span>
                <span>
                  <strong>Packed fresh, sent same day</strong>
                  <small>At your door in about an hour.</small>
                </span>
              </div>
            </div>

            <div className="story-art-col">
              <div data-delivery-art className="story-art-frame">
                <DeliveryScene className="story-art" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  SCENE 5 — freshness at home                                      */}
      {/* ---------------------------------------------------------------- */}
      <section data-scene="kitchen" className="story-scene">
        <div className="story-stage story-stage--split">
          <div className="story-split">
            <div className="story-art-col">
              <div data-kitchen-art className="story-art-frame">
                <KitchenScene className="story-art" />
              </div>
            </div>

            <div data-kitchen-copy className="story-copy">
              <span className="story-kicker">Scene 05 · Your kitchen</span>
              <h2 className="story-h2">
                Fresh vegetables.
                <br />
                <span className="story-accent">Happy families.</span>
              </h2>
              <p className="story-body">Every meal deserves freshness.</p>
              <p data-kitchen-note className="story-note">
                <span aria-hidden>🍲</span> From the morning mandi to your dinner plate — the same day.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/*  SCENE 6 — into the shop                                          */}
      {/* ---------------------------------------------------------------- */}
      <section data-scene="finale" className="story-scene story-scene--finale">
        <div className="story-stage story-stage--finale">
          <div className="story-sky story-sky--finale" aria-hidden />
          <div data-finale-basket className="story-finale-basket" aria-hidden>
            <BasketFallback />
          </div>

          <div data-finale-copy className="story-finale-copy">
            <span className="story-kicker">Scene 06 · Your turn</span>
            <h2 className="story-h2 story-h2--big">
              Now it’s your turn
              <br />
              <span className="story-accent">to fill the basket.</span>
            </h2>
            <p className="story-body">Today’s sabzi is already picked. Weigh exactly what you need.</p>
          </div>

          <div data-finale-cta className="story-finale-cta">
            <button type="button" className="story-cta" onClick={onStartShopping}>
              Start shopping <span aria-hidden>→</span>
            </button>
            <p className="story-cta-note">25+ saal, ek hi jagah dukaan</p>
          </div>
        </div>
      </section>
    </div>
  );
}
