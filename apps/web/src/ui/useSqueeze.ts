import { type RefObject, useLayoutEffect } from 'react';

/** What each of them takes away is in `styles.css`. */
const LEVELS = [1, 2, 3];

/**
 * Marks a column with `data-squeeze` when it doesn't fit, with the lowest level at which it does. What matters least
 * goes first. After every change, because what lies in it is not known here.
 */
export function useSqueeze(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => makeFit(el);
    measure();
    addEventListener('resize', measure);
    return () => removeEventListener('resize', measure);
  });
  // The items move between the piles on top and the map, once the map knows its new size. Nothing else tells of that.
  useLayoutEffect(() => {
    const el = ref.current;
    const piles = el?.firstElementChild;
    if (!el || !piles || typeof ResizeObserver === 'undefined') return; // jsdom
    const observer = new ResizeObserver(() => makeFit(el));
    observer.observe(piles);
    return () => observer.disconnect();
  }, [ref]);
}

function makeFit(el: HTMLElement) {
  // Measuring makes what scrolls whole for a moment, which would take the reader back to its top.
  const scrolled = [el, ...el.querySelectorAll('[data-part="actions"]')].map(
    (x) => [x, x.scrollTop] as const,
  );
  squeeze(el);
  for (const [x, top] of scrolled) x.scrollTop = top;
}

function squeeze(el: HTMLElement) {
  // The list of choices, everyone's result and what happened then shrink and scroll, but what matters less goes before
  // any of it does.
  const list = el.querySelector('[data-list], [data-over], [data-past]');
  const isCut = () => [el, list].some((x) => x && x.scrollHeight > x.clientHeight + 1);
  delete el.dataset.squeeze;
  for (const level of LEVELS) {
    if (!isCut()) return;
    el.dataset.squeeze = Array.from({ length: level }, (_, i) => i + 1).join(' ');
  }
}
