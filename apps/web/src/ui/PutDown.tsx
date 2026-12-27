import type { FactionId } from '@root/engine';
import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import { isChampion } from '../lib/choose.ts';
import type { Held, Point } from '../lib/drag.ts';
import { placeOf } from './Destination.tsx';
import { WoodenIcon } from './Wooden.tsx';

/** How many of them are drawn at most. The number on them says the rest. */
const DRAWN = 3;

/** An army where it was put down, as on a table, until its player says how many of them go. */
export function PutDown({ held, faction }: { held: Held; faction: FactionId }) {
  const { aim, at, amount, grab } = held;
  /** From the corner of the place, so that they stay on it when an enlarged map moves. */
  const offset = useRef<Point | null>(null);
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' });
  useLayoutEffect(() => {
    if (!aim) return;
    offset.current = null;
    const settle = () => {
      const place = placeOf(aim);
      if (!place) return;
      offset.current ??= isIn(place, at)
        ? { x: at.x - place.left, y: at.y - place.top }
        : { x: place.width / 2, y: place.height / 2 };
      const { x, y } = offset.current;
      setStyle({ transform: `translate(${place.left + x}px, ${place.top + y}px)` });
    };
    settle();
    document.addEventListener('scroll', settle, true);
    addEventListener('resize', settle);
    return () => {
      document.removeEventListener('scroll', settle, true);
      removeEventListener('resize', settle);
    };
  }, [aim, at]);
  if (!amount) return null;
  const leader = isChampion(grab.thing) ? grab.thing.split(':')[2] : undefined;
  const count = leader ? 1 : Math.min(DRAWN, amount.value);
  return (
    <div
      aria-hidden="true"
      data-put-down=""
      className="pointer-events-none fixed top-0 left-0 z-40"
      style={style}
    >
      <div className="relative flex w-max -translate-1/2 drop-shadow-lg">
        {Array.from({ length: count }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: they are all alike
          <WoodenIcon key={i} faction={faction} name={leader} className="-ml-5 size-11 first:ml-0" />
        ))}
        <span className="absolute -right-2 -bottom-1 rounded-full bg-ink px-1.5 text-sm font-semibold text-panel">
          {amount.isChosen ? `${leader ? '+' : ''}${amount.value}` : '?'}
        </span>
      </div>
    </div>
  );
}

const isIn = ({ left, top, right, bottom }: DOMRect, { x, y }: Point) =>
  x > left && x < right && y > top && y < bottom;
