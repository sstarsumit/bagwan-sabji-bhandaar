import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom/client';
import Lenis from 'lenis';
import { useReducedMotion } from 'framer-motion';
import StoryExperience from './story/StoryExperience';
import CartDrawer from './components/CartDrawer';
import AuthModal from './components/AuthModal';
import AccountPanel from './components/AccountPanel';
import ShopHome from './sections/ShopHome';
import AboutPage from './pages/About';
import OrderTrackPage from './pages/OrderTrack';
import { useRoute } from './lib/router';
import { getLenis, setLenis } from './lib/scroll';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useCatalog } from './hooks/useProducts';
import { bootstrapAuth, useAuth } from './store/auth';
import { useCart } from './store/cart';
import './index.css';

// Admin panel is loaded only when the admin route is opened, so the shop stays fast.
const AdminApp = lazy(() => import('./admin/AdminApp'));

function useSmoothScroll(enabled: boolean) {
  const ref = useRef<Lenis | null>(null);

  useEffect(() => {
    if (!enabled) {
      ref.current = null;
      return;
    }

    const lenis = new Lenis({ duration: 1.05, smoothWheel: true });
    ref.current = lenis;
    setLenis(lenis);

    // Keep GSAP ScrollTrigger in sync with Lenis' native-scroll drive.
    const updateTrigger = () => ScrollTrigger.update();
    lenis.on('scroll', updateTrigger);

    // Smooth in-page anchors. Hash routes (#/about) are skipped so the router can handle them.
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      const anchor = event
        .composedPath()
        .find(node => node instanceof HTMLAnchorElement && node.href) as HTMLAnchorElement | undefined;
      if (!anchor) return;

      const target = new URL(anchor.href);
      const current = new URL(window.location.href);
      if (target.host !== current.host || target.pathname !== current.pathname) return;
      if (!target.hash || target.hash.startsWith('#/')) return;

      const element = document.getElementById(decodeURIComponent(target.hash.slice(1)));
      if (!element) return;

      event.preventDefault();
      lenis.scrollTo(element, { offset: -8 });
    };
    document.addEventListener('click', onClick);

    let frame = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      document.removeEventListener('click', onClick);
      lenis.off('scroll', updateTrigger);
      cancelAnimationFrame(frame);
      lenis.destroy();
      ref.current = null;
      setLenis(null);
    };
  }, [enabled]);

  return ref;
}

function Storefront() {
  const catalog = useCatalog();
  useCart();
  const { user } = useAuth();
  const reduced = useReducedMotion();

  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const shopRef = useRef<HTMLDivElement>(null);

  const goToShop = () => {
    const target = shopRef.current;
    if (!target) return;
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(target, { immediate: false });
    else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  const openAccount = () => {
    if (user) setAccountOpen(true);
    else setAuthOpen(true);
  };

  return (
    <div className="relative min-h-screen bg-[var(--paper)]">
      <StoryExperience onStartShopping={goToShop} />

      <div ref={shopRef} id="shop-home" className="scroll-mt-4">
        <ShopHome
          catalog={catalog}
          onOpenCart={() => setCartOpen(true)}
          onAccount={openAccount}
          userName={user?.name}
        />
      </div>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        products={catalog.products}
        settings={catalog.settings}
        onOrderPlaced={catalog.refresh}
        onRequireAuth={() => {
          setCartOpen(false);
          setAuthOpen(true);
        }}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={() => setAuthOpen(false)}
      />

      <AccountPanel
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        onRequireAuth={() => setAuthOpen(true)}
        settings={catalog.settings}
      />
    </div>
  );
}

function App() {
  const reduced = useReducedMotion();
  const route = useRoute();
  const lenisRef = useSmoothScroll(!reduced);

  useEffect(() => {
    bootstrapAuth();
  }, []);

  useEffect(() => {
    if (lenisRef.current) lenisRef.current.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);
    const timer = window.setTimeout(() => ScrollTrigger.refresh(), 80);
    return () => window.clearTimeout(timer);
  }, [route, lenisRef]);

  if (route === '/admin' || route.startsWith('/admin/')) {
    return (
      <Suspense
        fallback={
          <div className="grid min-h-screen place-items-center bg-[var(--paper)] text-sm text-[var(--ink)]/50">
            Loading admin panel…
          </div>
        }
      >
        <AdminApp />
      </Suspense>
    );
  }

  if (route.startsWith('/track/')) {
    const reference = decodeURIComponent(route.slice('/track/'.length));
    return <OrderTrackPage reference={reference} />;
  }

  return route === '/about' ? <AboutPage /> : <Storefront />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
