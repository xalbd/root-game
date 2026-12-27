import { useEffect, useState } from 'react';

/** As long as for the cards in hand, so that nothing flickers under a passing mouse. */
const DELAY = 250;

/** How long a finger stays on something to read about it, and how far it may slip meanwhile. */
const PRESS = 500;
const SLIP = 10;

/** What a tap is for already: taking part in the choice, or picking something up. */
const USED = '[data-grab], [data-legal], [data-pick-piece], [data-hit-piece], [data-token-asked]';

/**
 * The element that a mouse rests on, or that has the keyboard's focus, or null. Only those that match count. A click
 * closes it until something else was pointed at. With `taps`, a finger opens it too: with a tap where that has no other
 * use, and by staying on it anywhere.
 */
export function usePointedAt(selector: string, { delay = DELAY, taps = false } = {}): Element | null {
  const [shown, setShown] = useState<Element | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    let current: Element | null = null;
    const hide = () => {
      window.clearTimeout(timer);
      current = null;
      setShown(null);
    };
    const find = (target: EventTarget | null) =>
      target instanceof Element ? target.closest(selector) : null;
    // What you hold would be under it.
    const show = (from: Element) => {
      const can = from.isConnected && !document.querySelector('[data-held]');
      if (can) setShown(from);
      return can;
    };
    const look = (target: EventTarget | null) => {
      const from = find(target);
      if (from === current) return;
      hide();
      if (!from) return;
      current = from;
      timer = window.setTimeout(() => show(from), delay);
    };
    let press: { timer: number; x: number; y: number } | null = null;
    /** Then letting go isn't a tap. */
    let isPressed = false;
    const letGo = () => {
      window.clearTimeout(press?.timer);
      press = null;
    };
    const onPress = (e: PointerEvent) => {
      letGo();
      isPressed = false;
      const from = find(e.target);
      // A second finger enlarges the map.
      if (!taps || e.pointerType !== 'touch' || !e.isPrimary || !from) return;
      const open = () => {
        isPressed = show(from);
        if (isPressed) current = from;
      };
      press = { timer: window.setTimeout(open, PRESS), x: e.clientX, y: e.clientY };
    };
    const onSlip = (e: PointerEvent) =>
      press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLIP && letGo();
    // Something that appears under a resting pointer isn't being pointed at, though browsers send an event for it.
    let at = '';
    const onPointer = (e: PointerEvent) => {
      onSlip(e);
      if (e.pointerType !== 'mouse' || at === `${e.clientX},${e.clientY}`) return;
      at = `${e.clientX},${e.clientY}`;
      look(e.target);
    };
    /** Stays closed until something else was pointed at. */
    const close = (from: Element | null) => {
      hide();
      current = from;
    };
    let tapped: Element | null = null;
    const onDown = (e: PointerEvent) => {
      tapped = current;
      close(e.pointerType === 'mouse' ? find(e.target) : null);
      onPress(e);
    };
    const onClick = (e: MouseEvent) => {
      if (isPressed) {
        isPressed = false;
        e.preventDefault();
        return e.stopPropagation();
      }
      const from = find(e.target);
      if ((e as PointerEvent).pointerType !== 'touch' || !from || from.closest(USED)) return;
      // A second tap closes it.
      if (from === tapped) return;
      current = from;
      show(from);
    };
    const onFocus = (e: FocusEvent) => {
      if (e.target instanceof Element && e.target.matches(':focus-visible')) look(e.target);
      // Letting go after staying on something moves the focus there too.
      else if (!isPressed) hide();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close(current);
    /** Only what moves it: a list beside it may scroll because of the same tap. */
    const onScroll = (e: Event) => e.target instanceof Node && e.target.contains(current) && hide();
    document.addEventListener('pointermove', onPointer);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('pointerup', letGo);
    document.addEventListener('pointercancel', letGo);
    // Before what is tapped can be drawn anew.
    if (taps) document.addEventListener('click', onClick, true);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('keydown', onKey);
    document.addEventListener('scroll', onScroll, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointermove', onPointer);
      letGo();
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerup', letGo);
      document.removeEventListener('pointercancel', letGo);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('scroll', onScroll, true);
    };
  }, [selector, delay, taps]);

  return shown;
}
