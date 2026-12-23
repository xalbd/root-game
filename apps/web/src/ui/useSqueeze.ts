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
    const measure = () => {
      // Measuring makes what scrolls whole for a moment, which would take the reader back to its top.
      const scrolled = [el, ...el.querySelectorAll('[data-part="actions"]')].map(
        (x) => [x, x.scrollTop] as const,
      );
      squeeze();
      for (const [x, top] of scrolled) x.scrollTop = top;
    };
    const squeeze = () => {
      // The list of choices shrinks and scrolls, but what matters less goes before any of it does.
      const list = el.querySelector('[data-list]');
      const isCut = () => [el, list].some((x) => x && x.scrollHeight > x.clientHeight + 1);
      delete el.dataset.squeeze;
      for (const level of LEVELS) {
        if (!isCut()) return;
        el.dataset.squeeze = Array.from({ length: level }, (_, i) => i + 1).join(' ');
      }
    };
    measure();
    addEventListener('resize', measure);
    return () => removeEventListener('resize', measure);
  });
}
