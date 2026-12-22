import type { Seat, Zone } from '@root/engine';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { cardArt } from '../lib/art.ts';
import { thingOf } from '../lib/choose.ts';
import { wasDropped } from '../lib/drag.ts';
import { DISCARD, seatSpot } from '../lib/drop.ts';
import { cardMotionsSince } from '../lib/motion.ts';
import { useRoom } from '../lib/store.ts';

/** How long one card takes, as in styles.css, and how long after it the next one starts. */
const LASTS = 600;
const APART = 120;
/** So many at once only happen when a whole pile goes. */
const MAX_CARDS = 12;

interface Flight {
  key: string;
  card: string | null;
  from: DOMRect;
  to: DOMRect;
  wait: number;
}

/** Cards on their way over a table that already shows where they ended up. Those that are hidden show their back. */
export function CardMotions({ you }: { you: Seat | null }) {
  const log = useRoom((room) => room.log);
  const seen = useRef(log.length);
  const [flights, setFlights] = useState<Flight[]>([]);

  useEffect(() => {
    if (log.length === seen.current) return;
    const before = seen.current;
    seen.current = log.length;
    const moved = cardMotionsSince(log, before);
    // Whoever dragged a card there has just seen it move.
    const shown = (wasDropped(before) ? moved.slice(1) : moved).slice(0, MAX_CARDS);
    const landed = new Map<string, number>();
    setFlights(
      shown.flatMap(({ card, ...zones }, i) => {
        // A card that goes on from where it went, such as one that is crafted and discarded, lands there first.
        const wait = Math.max(i * APART, (card && landed.get(card)) || 0);
        if (card) landed.set(card, wait + LASTS);
        const [from, to] = [zones.from, zones.to].map((zone) => placeOf(zone, you)?.getBoundingClientRect());
        return from && to ? [{ key: `${log.length} ${i}`, card, from, to, wait }] : [];
      }),
    );
  }, [log, you]);
  useEffect(() => {
    if (flights.length === 0) return;
    const last = Math.max(...flights.map((f) => f.wait));
    const timer = setTimeout(() => setFlights([]), last + LASTS);
    return () => clearTimeout(timer);
  }, [flights]);

  return flights.map(({ key, card, from, to, wait }) => (
    <div
      key={key}
      aria-hidden="true"
      data-flying={card ?? 'hidden'}
      className="motion-move pointer-events-none fixed top-0 left-0 z-40"
      style={{ '--from': middleOf(from), '--to': middleOf(to), animationDelay: `${wait}ms` } as CSSProperties}
    >
      <div className="-translate-1/2 drop-shadow-lg">
        {card ? <img src={cardArt(card)} alt="" className="w-16 max-w-none rounded-md" /> : <CardBack />}
      </div>
    </div>
  ));
}

const middleOf = ({ x, y, width, height }: DOMRect) => `${x + width / 2}px, ${y + height / 2}px`;

const CardBack = () => (
  <div className="h-22 w-16 rounded-md border-2 border-panel bg-ink p-1">
    <div className="size-full rounded-sm border border-panel/50" />
  </div>
);

/** The part of the table that stands for this place. A phone shows only one of several. */
function placeOf(zone: Zone, you: Seat | null): Element | null {
  const find = (attribute: string, value: string) =>
    [...document.querySelectorAll(`[${attribute}="${value}"]`)].find((x) => x.getClientRects().length > 0) ??
    null;
  switch (zone.zone) {
    case 'deck':
    case 'available':
      return find('data-zone', zone.zone);
    case 'discard':
      return find('data-zone', 'discard') ?? find('data-drop', DISCARD);
    case 'hand':
      return (zone.seat === you && find('data-zone', 'hand')) || find('data-drop', seatSpot(zone.seat));
    case 'pile': {
      const { seat, pile } = zone;
      return find('data-drop', thingOf({ at: 'pile', seat, pile })) ?? find('data-drop', seatSpot(seat));
    }
    case 'play':
      return find('data-drop', seatSpot(zone.seat));
  }
}
