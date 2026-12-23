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
      const isCut = () => el.scrollHeight > el.clientHeight + 1;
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
