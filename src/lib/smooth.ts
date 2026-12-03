import Lenis from 'lenis';

// Inertial smooth scrolling for mouse/trackpad users only. Touch devices keep native momentum scrolling,
// and reduced-motion users get plain scrolling.
let inst: Lenis | null = null;
let raf = 0;

export function startSmooth() {
  if (inst || typeof window === 'undefined') return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (reduce || !fine) return;
  inst = new Lenis({ lerp: 0.1, smoothWheel: true });
  const loop = (t: number) => { inst?.raf(t); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
}
export function stopSmooth() { cancelAnimationFrame(raf); inst?.destroy(); inst = null; }
/** Lock page scroll while a drawer or modal is open. */
export function lockScroll(lock: boolean) {
  if (lock) inst?.stop(); else inst?.start();
  document.body.style.overflow = lock ? 'hidden' : '';
}
export function toTop() { if (inst) inst.scrollTo(0, { immediate: true }); else window.scrollTo(0, 0); }
/** Scrolls to the element with this id, waiting up to 3 s for it to exist (the page may still be mounting). */
export function scrollToId(id: string, tries = 0): void {
  const el = document.getElementById(id);
  if (el) {
    // Lenis remembers the previous page's height until it is told to measure again; without this the jump from a
    // shorter page stops at that page's last pixel. Offset 0: the section's own scroll-margin keeps it below the header.
    inst?.resize();
    scrollToEl(el, 0);
    return;
  }
  if (tries < 30) setTimeout(() => scrollToId(id, tries + 1), 100);
}
export function scrollToEl(el: HTMLElement, offset = -130) { if (inst) inst.scrollTo(el, { offset }); else el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
