import { type RefObject, useEffect, useRef } from 'react';

/**
 * A button that was pressed is often gone or disabled afterwards, and the browser then sends keyboard users back
 * to the top of the page. If the focus was in the panel, move it to the panel's title: its first element with
 * tabindex -1. `step` changes whenever the panel asks something else.
 */
export function useKeepFocus(panel: RefObject<HTMLElement | null>, step: string) {
  const inside = useRef(false);
  const lastStep = useRef(step);

  // A disappearing element sends no event, so this stays true until the user goes elsewhere.
  useEffect(() => {
    const isInside = (e: Event) => panel.current?.contains(e.target as Node) ?? false;
    const onFocus = (e: Event) => {
      inside.current = isInside(e);
    };
    const onPointer = (e: Event) => {
      inside.current &&= isInside(e);
    };
    document.addEventListener('focusin', onFocus);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [panel]);

  // After every render, because the browser drops the focus of a disabled button a moment later.
  useEffect(() => {
    const changed = lastStep.current !== step;
    lastStep.current = step;
    if (!inside.current || !(changed || document.activeElement === document.body)) return;
    panel.current?.querySelector<HTMLElement>('[tabindex="-1"]')?.focus({ preventScroll: true });
  });
}
