import { useEffect, useState } from 'react';

/**
 * Hash routes:
 *   #/            storefront
 *   #/about       about page
 *   #/admin       admin panel
 *   #/admin/<section>?query  admin section (e.g. orders?ref=BSB-...)
 */
export function parseHash(hash: string): string {
  const clean = hash.replace(/^#/, '').split('?')[0].replace(/\/+$/, '');
  if (!clean) return '/';
  return clean.startsWith('/') ? clean : `/${clean}`;
}

export function navigate(to: string) {
  const target = to === '/' ? '#/' : `#${to.startsWith('/') ? to : `/${to}`}`;
  if (window.location.hash === target) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    return;
  }
  window.location.hash = target;
}

export function useRoute(): string {
  const [route, setRoute] = useState<string>(() =>
    typeof window === 'undefined' ? '/' : parseHash(window.location.hash)
  );

  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return route;
}
