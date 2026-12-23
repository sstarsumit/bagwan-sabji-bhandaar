import type Lenis from 'lenis';

let instance: Lenis | null = null;

export function setLenis(lenis: Lenis | null) {
  instance = lenis;
}

export function getLenis() {
  return instance;
}

export function scrollToTop(immediate = true) {
  if (instance) instance.scrollTo(0, { immediate });
  else window.scrollTo({ top: 0, behavior: immediate ? 'auto' : 'smooth' });
}

export function scrollToSection(id: string) {
  const element = document.getElementById(id);
  if (!element) return;
  if (instance) instance.scrollTo(element, { offset: -8 });
  else element.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
