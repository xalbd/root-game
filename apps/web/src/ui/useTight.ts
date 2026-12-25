import { type RefObject, useLayoutEffect } from 'react';

/** Smaller than this, text can't be read. Then it scrolls. */
const SMALLEST = 0.78;
/** Down to here, reading is no effort. */
const EASY = 0.87;
/** What the question now is about. */
const NEEDED = '.seat-body :is(.board-piece-can, .board-piece-on)';

/**
 * Marks a list by how much room it has, after every change, because what lies in it is not known here:
 * - `data-roomy` while there is room to spare, if it `mayGrow`: "cards" for what crafted cards say too, or "abilities".
 * - `data-tight` when it doesn't fit, so that its parts can take less room. If that isn't enough, `--tight` makes them
 *   smaller, and then it is "most".
 * - `data-wraps` on a list of crafted cards that may take a second row even so.
 * - `data-folded` on parts that make room for an expanded one, or, with many players, for all of them.
 */
export function useTight(ref: RefObject<HTMLElement | null>, mayGrow = false, hasExpanded = false) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      settle();
      // Whatever room is left goes to names of crafted cards that were cut short.
      for (const list of el.querySelectorAll<HTMLElement>('.crafted-list')) {
        const isShort = (name: Element) => name.scrollWidth > name.clientWidth;
        if (![...list.querySelectorAll('.chip-name')].some(isShort)) continue;
        list.dataset.wraps = '';
        if (el.scrollHeight > el.clientHeight) delete list.dataset.wraps;
      }
    };
    const settle = () => {
      for (const list of el.querySelectorAll<HTMLElement>('[data-wraps]')) delete list.dataset.wraps;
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
        const from = Number(el.style.getPropertyValue('--tight')) || 1;
        for (let zoom = from - 0.03; isCut() && zoom >= smallest; zoom -= 0.03)
          el.style.setProperty('--tight', `${zoom}`);
      };
      shrinkTo(EASY);
      if (!isCut()) return;
      el.dataset.tight = 'most';
      el.style.removeProperty('--tight');
      shrinkTo(SMALLEST);
      // From the player who has their turn last. The one who plays now stays whole, and so does what can be clicked.
      const canFold = others.filter((x) => x.querySelector(NEEDED) === null && !x.matches('.seat-playing'));
      if (!isCut() || canFold.length === 0) return;
      while (isCut() && canFold.length > 0) canFold.pop()?.setAttribute('data-folded', '');
      // What is left of the room makes the others easier to read.
      for (let zoom = SMALLEST; !isCut() && zoom <= EASY; zoom += 0.03)
        el.style.setProperty('--tight', `${zoom}`);
      shrinkTo(SMALLEST);
    };
    measure();
    addEventListener('resize', measure);
    return () => removeEventListener('resize', measure);
  });
}
