import { type RefObject, useLayoutEffect } from 'react';

/** Smaller than this, text can't be read. Then it scrolls. */
const SMALLEST = 0.78;
/** Down to here, reading is no effort. */
const EASY = 0.87;

/**
 * Marks a list by how much room it has, after every change, because what lies in it is not known here:
 * - `data-roomy` while there is room to spare, if it `mayGrow`: "cards" for what crafted cards say too, or "abilities".
 * - `data-tight` when it doesn't fit, so that its parts can take less room. If that isn't enough, `--tight` makes them
 *   smaller, and then it is "most".
 * - `data-folded` on parts that make room for an expanded one.
 */
export function useTight(ref: RefObject<HTMLElement | null>, mayGrow = false, hasExpanded = false) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const isCut = () => el.scrollHeight > el.clientHeight;
      delete el.dataset.tight;
      el.style.removeProperty('--tight');
      const others = [...el.children].filter((x) => !x.hasAttribute('data-expanded'));
      for (const x of el.children) x.removeAttribute('data-folded');
      if (hasExpanded) {
        delete el.dataset.roomy;
        // From the bottom, and no more than it takes.
        const body = el.querySelector('[data-expanded] .seat-body');
        const isShort = () => isCut() || (body !== null && body.scrollHeight > body.clientHeight);
        while (isShort() && others.length > 0) others.pop()?.setAttribute('data-folded', '');
        return;
      }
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
