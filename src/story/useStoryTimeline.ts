import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { storyFrame, resetStoryFrame } from './storyFrame';

gsap.registerPlugin(ScrollTrigger);

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

interface Options {
  rootRef: RefObject<HTMLDivElement>;
  reduced: boolean;
  onSceneChange?: (scene: number) => void;
  /** Mobile uses a short hero instead of the scroll story. */
  enabled?: boolean;
}

/**
 * All scroll choreography lives here, away from the JSX.
 * Every timeline and ScrollTrigger is created inside a gsap.context scoped to
 * the story root, so a single revert() cleans everything up on unmount.
 */
export function useStoryTimeline({ rootRef, reduced, onSceneChange, enabled = true }: Options) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !enabled) return;

    resetStoryFrame();
    root.dataset.reduced = reduced ? 'true' : 'false';

    const scenes = Array.from(root.querySelectorAll<HTMLElement>('[data-scene]'));

    /* ---------------------------------------------------------------- */
    /*  Reduced motion: no scroll animation, everything already visible  */
    /* ---------------------------------------------------------------- */
    if (reduced) {
      storyFrame.drop = 1;
      storyFrame.fill = 1;
      gsap.set(root.querySelectorAll('[data-reveal]'), { autoAlpha: 1, y: 0, clearProps: 'transform' });
      gsap.set(root.querySelectorAll('[data-caption]'), { autoAlpha: 1, y: 0 });
      gsap.set(root.querySelectorAll('[data-caption]:not(:first-child)'), { autoAlpha: 0 });
      return;
    }

    const ctx = gsap.context(() => {
      const scrub = (trigger: Element) => ({
        trigger,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.6,
        invalidateOnRefresh: true
      });

      /* -------------------------------------------------------------- */
      /*  Scene 1 + 2 — empty basket, then vegetables arrive            */
      /* -------------------------------------------------------------- */
      const basketScene = root.querySelector<HTMLElement>('[data-scene="basket"]');
      if (basketScene) {
        ScrollTrigger.create({
          trigger: basketScene,
          start: 'top top',
          end: 'bottom bottom',
          invalidateOnRefresh: true,
          onUpdate: self => {
            const progress = self.progress;
            storyFrame.fill = clamp01((progress - 0.3) / 0.66);
            storyFrame.camera = progress;
          },
          onToggle: self => {
            storyFrame.visible = self.isActive;
          }
        });

        const basketTl = gsap.timeline({ scrollTrigger: scrub(basketScene) });

        // Scene 1 copy leaves as the camera walks in.
        basketTl.to('[data-hero-copy]', { autoAlpha: 0, y: -80, ease: 'power2.in', duration: 0.22 }, 0.1);
        basketTl.to('[data-scroll-cue]', { autoAlpha: 0, duration: 0.08 }, 0.04);

        // Scene 2 captions cycle through the fill.
        const captions = gsap.utils.toArray<HTMLElement>('[data-caption]', root);
        captions.forEach((caption, index) => {
          const start = 0.34 + index * 0.19;
          basketTl.fromTo(
            caption,
            { autoAlpha: 0, y: 34 },
            { autoAlpha: 1, y: 0, ease: 'power2.out', duration: 0.08 },
            start
          );
          basketTl.to(caption, { autoAlpha: 0, y: -28, ease: 'power2.in', duration: 0.07 }, start + 0.13);
        });

        basketTl.fromTo(
          '[data-fill-meter]',
          { scaleX: 0 },
          { scaleX: 1, ease: 'none', duration: 1 },
          0
        );
      }

      /* -------------------------------------------------------------- */
      /*  Scene 3 — the local market                                    */
      /* -------------------------------------------------------------- */
      const marketScene = root.querySelector<HTMLElement>('[data-scene="market"]');
      if (marketScene) {
        gsap.fromTo(
          '[data-market-art]',
          { scale: 0.88, yPercent: 6 },
          { scale: 1.06, yPercent: -4, ease: 'none', scrollTrigger: scrub(marketScene) }
        );

        gsap.utils.toArray<SVGGElement>('[data-market-art] [data-layer]').forEach(layer => {
          const depth = Number(layer.dataset.layer ?? 0.3);
          gsap.fromTo(
            layer,
            { y: 34 * depth },
            { y: -58 * depth, ease: 'none', scrollTrigger: scrub(marketScene) }
          );
        });

        const marketTl = gsap.timeline({ scrollTrigger: scrub(marketScene) });
        marketTl.fromTo('[data-market-copy]', { autoAlpha: 0, y: 54 }, { autoAlpha: 1, y: 0, duration: 0.2, ease: 'power2.out' }, 0.06);
        marketTl.fromTo(
          '[data-market-chip]',
          { autoAlpha: 0, y: 22, scale: 0.9 },
          { autoAlpha: 1, y: 0, scale: 1, duration: 0.16, stagger: 0.05, ease: 'back.out(1.6)' },
          0.16
        );
      }

      /* -------------------------------------------------------------- */
      /*  Scene 4 — the delivery journey                                */
      /* -------------------------------------------------------------- */
      const deliveryScene = root.querySelector<HTMLElement>('[data-scene="delivery"]');
      if (deliveryScene) {
        gsap.fromTo(
          '[data-delivery-art]',
          { scale: 0.92, xPercent: 3 },
          { scale: 1.04, xPercent: -3, ease: 'none', scrollTrigger: scrub(deliveryScene) }
        );

        gsap.utils.toArray<SVGGElement>('[data-delivery-art] [data-layer]').forEach(layer => {
          const depth = Number(layer.dataset.layer ?? 0.3);
          gsap.fromTo(layer, { x: 26 * depth }, { x: -40 * depth, ease: 'none', scrollTrigger: scrub(deliveryScene) });
        });

        const scooter = root.querySelector('[data-scooter]');
        if (scooter) {
          gsap.fromTo(
            scooter,
            { x: -250, y: 46, rotate: -2.5 },
            {
              x: 300,
              y: -26,
              rotate: 1.6,
              ease: 'none',
              scrollTrigger: { ...scrub(deliveryScene), scrub: 0.8 }
            }
          );
        }

        const deliveryTl = gsap.timeline({ scrollTrigger: scrub(deliveryScene) });
        deliveryTl.fromTo('[data-delivery-copy]', { autoAlpha: 0, y: 54 }, { autoAlpha: 1, y: 0, duration: 0.2, ease: 'power2.out' }, 0.05);
        deliveryTl.fromTo(
          '[data-pin]',
          { autoAlpha: 0, y: -170 },
          { autoAlpha: 1, y: 0, duration: 0.22, ease: 'bounce.out' },
          0.42
        );
        deliveryTl.fromTo(
          '[data-delivery-badge]',
          { autoAlpha: 0, scale: 0.8 },
          { autoAlpha: 1, scale: 1, duration: 0.16, ease: 'back.out(1.8)' },
          0.58
        );
      }

      /* -------------------------------------------------------------- */
      /*  Scene 5 — freshness at home                                   */
      /* -------------------------------------------------------------- */
      const kitchenScene = root.querySelector<HTMLElement>('[data-scene="kitchen"]');
      if (kitchenScene) {
        gsap.fromTo(
          '[data-kitchen-art]',
          { scale: 0.9, yPercent: 8 },
          { scale: 1.05, yPercent: -3, ease: 'none', scrollTrigger: scrub(kitchenScene) }
        );

        gsap.utils.toArray<SVGGElement>('[data-kitchen-art] [data-layer]').forEach(layer => {
          const depth = Number(layer.dataset.layer ?? 0.3);
          gsap.fromTo(layer, { y: 24 * depth }, { y: -46 * depth, ease: 'none', scrollTrigger: scrub(kitchenScene) });
        });

        const kitchenTl = gsap.timeline({ scrollTrigger: scrub(kitchenScene) });
        kitchenTl.fromTo(
          '[data-shopping-bag]',
          { rotate: -6, y: 24 },
          { rotate: 4, y: -12, ease: 'none', duration: 1 },
          0
        );
        kitchenTl.fromTo('[data-kitchen-copy]', { autoAlpha: 0, y: 54 }, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power2.out' }, 0.08);
        kitchenTl.fromTo(
          '[data-kitchen-note]',
          { autoAlpha: 0, y: 20 },
          { autoAlpha: 1, y: 0, duration: 0.2, ease: 'power2.out' },
          0.3
        );
      }

      /* -------------------------------------------------------------- */
      /*  Scene 6 — hand-off into the shop                              */
      /* -------------------------------------------------------------- */
      const finaleScene = root.querySelector<HTMLElement>('[data-scene="finale"]');
      if (finaleScene) {
        const finaleTl = gsap.timeline({
          scrollTrigger: {
            trigger: finaleScene,
            start: 'top 80%',
            end: 'bottom bottom',
            scrub: 0.6,
            invalidateOnRefresh: true
          }
        });
        finaleTl.fromTo('[data-finale-basket]', { scale: 1.45, autoAlpha: 0, y: 60 }, { scale: 1, autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out' }, 0);
        finaleTl.fromTo('[data-finale-copy]', { autoAlpha: 0, y: 48 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 0.25);
        finaleTl.fromTo('[data-finale-cta]', { autoAlpha: 0, scale: 0.92 }, { autoAlpha: 1, scale: 1, duration: 0.25, ease: 'back.out(1.6)' }, 0.45);
      }

      /* -------------------------------------------------------------- */
      /*  Ambient life: floating leaves and slow sway                   */
      /* -------------------------------------------------------------- */
      gsap.utils.toArray<HTMLElement>('[data-leaf]', root).forEach((leaf, index) => {
        const drift = 22 + (index % 4) * 12;
        gsap.to(leaf, {
          y: `+=${drift}`,
          x: `+=${index % 2 ? drift * 0.7 : -drift * 0.5}`,
          rotate: index % 2 ? 14 : -12,
          duration: 6 + (index % 5) * 1.4,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
          delay: index * 0.3
        });
      });


      /* Scene index for the progress rail */
      scenes.forEach((scene, index) => {
        ScrollTrigger.create({
          trigger: scene,
          start: 'top center',
          end: 'bottom center',
          onToggle: self => {
            if (self.isActive) onSceneChange?.(index);
          }
        });
      });

      /* Intro: the basket genuinely drops on load, with a soft bounce. */
      const dropState = { value: 0 };
      gsap.to(dropState, {
        value: 1,
        duration: 1.7,
        delay: 0.2,
        ease: 'bounce.out',
        onUpdate: () => {
          storyFrame.drop = dropState.value;
        },
        onComplete: () => {
          storyFrame.drop = 1;
        }
      });

      /* Intro reveal (time based, not scroll based) */
      gsap.timeline({ delay: 0.1 })
        .from('[data-brand-mark]', { autoAlpha: 0, scale: 0.7, duration: 0.9, ease: 'power3.out' })
        .from('[data-hero-eyebrow]', { autoAlpha: 0, y: 18, duration: 0.6 }, 0.25)
        .from(
          '[data-hero-line]',
          { yPercent: 115, duration: 1.15, stagger: 0.09, ease: 'expo.out' },
          0.3
        )
        .from('[data-hero-sub]', { autoAlpha: 0, y: 20, duration: 0.8 }, 0.85)
        .from('[data-scroll-cue]', { autoAlpha: 0, y: 14, duration: 0.7 }, 1.05);
    }, root);

    // Layout shifts (fonts, images) can change scene heights.
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', refresh);
    const timer = window.setTimeout(refresh, 600);

    return () => {
      window.removeEventListener('load', refresh);
      window.clearTimeout(timer);
      ctx.revert();
    };
  }, [rootRef, reduced, onSceneChange, enabled]);
}
