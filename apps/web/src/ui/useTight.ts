import { type RefObject, useLayoutEffect } from 'react';

/** Smaller than this, text can't be read. Then it scrolls. */
const SMALLEST = 0.78;
/** Down to here, reading is no effort. */
const EASY = 0.87;

/**
 * Where there may be room to spare, marks it with `data-roomy` as long as more fits: "cards" for what crafted cards
 * say too, or "abilities". Marks an element with `data-tight` when what is in it doesn't fit, so that its parts can take less room. If that isn't
 * enough, `--tight` makes them smaller, and then `data-tight` is "most". After every change, because what lies in it is not known here.
 */
export function useTight(ref: RefObject<HTMLElement | null>, mayGrow = false) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const isCut = () => el.scrollHeight > el.clientHeight;
      delete el.dataset.tight;
      el.style.removeProperty('--tight');
      for (const more of mayGrow ? ['cards', 'abilities'] : []) {
        el.dataset.roomy = more;
        if (!isCut()) return;
      }
      delete el.dataset.roomy;
      if (!isCut()) return;
      el.dataset.tight = '';
      const shrinkTo = (smallest: number) => {
        for (let zoom = 0.97; isCut() && zoom >= smallest; zoom -= 0.03)
          el.style.setProperty('--tight', `${zoom}`);
      };
      shrinkTo(EASY);
      if (!isCut()) return;
      el.dataset.tight = 'most';
      el.style.removeProperty('--tight');
      shrinkTo(SMALLEST);
    };
    measure();
    addEventListener('resize', measure);
    return () => removeEventListener('resize', measure);
  });
}
