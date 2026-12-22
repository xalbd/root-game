import { type RefObject, useLayoutEffect } from 'react';

/** Smaller than this, text can't be read. Then it scrolls. */
const SMALLEST = 0.8;

/**
 * Marks an element with `data-tight` when what is in it doesn't fit, so that its parts can take less room. If that isn't
 * enough, `--tight-zoom` makes them smaller. After every change, because what lies in it is not known here.
 */
export function useTight(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const isCut = () => el.scrollHeight > el.clientHeight;
      delete el.dataset.tight;
      el.style.removeProperty('--tight-zoom');
      if (!isCut()) return;
      el.dataset.tight = '';
      for (let zoom = 0.97; isCut() && zoom >= SMALLEST; zoom -= 0.03)
        el.style.setProperty('--tight-zoom', `${zoom}`);
    };
    measure();
    addEventListener('resize', measure);
    return () => removeEventListener('resize', measure);
  });
}
