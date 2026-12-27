import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import { setZoom, showWholeMap, useZoom } from '../lib/mapZoom.ts';

interface Point {
  x: number;
  y: number;
}

/** Two fingers enlarge what is in a frame that scrolls, and what is between them stays there. One finger moves it. */
export function useMapZoom(frame: RefObject<HTMLElement | null>, isOn: boolean): number {
  const zoom = useZoom((s) => (isOn ? s.zoom : 1));
  const last = useRef(zoom);
  /** What two fingers hold, and where they are in the frame. */
  const grip = useRef<{ part: Point; at: Point } | null>(null);

  // Another game, or the same one on a larger screen, starts with all of it.
  useEffect(() => (isOn ? showWholeMap : undefined), [isOn]);

  useLayoutEffect(() => {
    const box = frame.current;
    const before = last.current;
    last.current = zoom;
    if (!box || before === zoom) return;
    const middle = { x: box.clientWidth / 2, y: box.clientHeight / 2 };
    const { at, part } = grip.current ?? { at: middle, part: partAt(box, middle, before) };
    grip.current = null;
    box.scrollTo({
      left: part.x * box.clientWidth * zoom - at.x,
      top: part.y * box.clientHeight * zoom - at.y,
      behavior: 'instant',
    });
  }, [frame, zoom]);

  useEffect(() => {
    const box = frame.current;
    if (!isOn || !box) return;
    let pinch: { spread: number; zoom: number; part: Point } | null = null;
    /** One finger on something that can't be picked up. */
    let pan: { from: Point; left: number; top: number } | null = null;
    /** Where fingers were put down. Their events go on there, and no longer reach the frame if it was drawn anew. */
    const touched = new Set<EventTarget>();
    const start = (e: TouchEvent) => {
      const [finger] = e.touches;
      if (e.target) follow(e.target);
      const isFree = !(e.target as Element).closest('[data-grab]');
      pan =
        finger && e.touches.length === 1 && isFree
          ? {
              from: { x: finger.clientX, y: finger.clientY },
              left: box.scrollLeft,
              top: box.scrollTop,
            }
          : null;
      if (e.touches.length !== 2) return;
      const { spread, at } = fingers(e, box);
      pinch = { spread, zoom: last.current, part: partAt(box, at, last.current) };
    };
    /**
     * Or the browser would move or enlarge something itself. After dragging a warrior quickly, Chrome would also take the
     * next tap, wherever it is, for one that stops a movement, and ignore it.
     */
    const keep = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
    };
    const move = (e: TouchEvent) => {
      keep(e);
      const [finger] = e.touches;
      if (pan && finger && e.touches.length === 1)
        return box.scrollTo({
          left: pan.left + pan.from.x - finger.clientX,
          top: pan.top + pan.from.y - finger.clientY,
          behavior: 'instant',
        });
      if (!pinch || e.touches.length !== 2) return;
      const { spread, at } = fingers(e, box);
      grip.current = { at, part: pinch.part };
      setZoom((pinch.zoom * spread) / pinch.spread);
    };
    const end = (e: TouchEvent) => {
      pan = null;
      if (e.touches.length < 2) pinch = null;
      if (e.touches.length === 0) letGo();
    };
    const follow = (target: EventTarget) => {
      touched.add(target);
      target.addEventListener('touchmove', move as EventListener, { passive: false });
      target.addEventListener('touchend', end as EventListener);
      target.addEventListener('touchcancel', end as EventListener);
    };
    const letGo = () => {
      for (const target of touched) {
        target.removeEventListener('touchmove', move as EventListener);
        target.removeEventListener('touchend', end as EventListener);
        target.removeEventListener('touchcancel', end as EventListener);
      }
      touched.clear();
    };
    box.addEventListener('touchstart', start, { passive: true });
    // Browsers only wait for an answer where such a listener was before the finger came.
    box.addEventListener('touchmove', keep, { passive: false });
    return () => {
      box.removeEventListener('touchstart', start);
      box.removeEventListener('touchmove', keep);
      letGo();
    };
  }, [frame, isOn]);

  return zoom;
}

/** Which part of everything is at a point of the frame, from 0 to 1 each way. */
const partAt = (box: HTMLElement, at: Point, zoom: number): Point => ({
  x: (box.scrollLeft + at.x) / (box.clientWidth * zoom),
  y: (box.scrollTop + at.y) / (box.clientHeight * zoom),
});

function fingers({ touches }: TouchEvent, box: HTMLElement) {
  const [a, b] = [touches[0] as Touch, touches[1] as Touch];
  const { left, top } = box.getBoundingClientRect();
  return {
    spread: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
    at: { x: (a.clientX + b.clientX) / 2 - left, y: (a.clientY + b.clientY) / 2 - top },
  };
}
