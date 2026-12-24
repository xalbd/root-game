import type { Item, ItemPiece, ItemZone, Seat, Zone } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { cardArt } from '../lib/art.ts';
import { clearingThing, thingOf } from '../lib/choose.ts';
import { wasDropped } from '../lib/drag.ts';
import { DISCARD, seatSpot } from '../lib/drop.ts';
import { flightsSince } from '../lib/motion.ts';
import { CardBack } from './CardBack.tsx';
import { ItemIcon } from './icons.tsx';
import { supplyOf } from './MapItems.tsx';

/** How long one of them takes, as in styles.css, and how long after it the next one starts. */
const LASTS = 600;
const APART = 120;
/** So many at once only happen when a whole pile goes. */
const MOST = 12;

/** Where a player's crafted items are, as long as their board has a box for them. */
export const craftedOf = (seat: Seat) => `crafted ${seat}`;

/** Where a pile of a player lies, if that is beside the map. */
export const pileZone = (seat: Seat, pile: string) => `pile ${seat} ${pile}`;

interface Flight {
  key: string;
  /** Null for the back of a card. */
  what: string | ItemPiece | null;
  from: DOMRect;
  to: DOMRect;
  wait: number;
}

/** Cards and items on their way over a table that already shows where they ended up. Hidden cards show their back. */
export function Flights({ log, you }: { log: PublicLogEntry[]; you: Seat | null }) {
  const seen = useRef(log.length);
  const [flights, setFlights] = useState<Flight[]>([]);

  useEffect(() => {
    if (log.length === seen.current) return;
    const before = seen.current;
    seen.current = log.length;
    const moved = flightsSince(log, before);
    // Whoever dragged a card there has just seen it move.
    const shown = (wasDropped(before) ? moved.slice(1) : moved).slice(0, MOST);
    const landed = new Map<string, number>();
    setFlights(
      shown.flatMap((x, i) => {
        const card = 'card' in x ? x.card : null;
        // A card that goes on from where it went, such as one that is crafted and discarded, lands there first.
        const wait = Math.max(i * APART, (card && landed.get(card)) || 0);
        if (card) landed.set(card, wait + LASTS);
        const [from, to] = (
          'card' in x
            ? [placeOf(x.from, you), placeOf(x.to, you)]
            : [itemPlace(x.from, x.item.item), itemPlace(x.to, x.item.item, x.item.id)]
        ).map((place) => place?.getBoundingClientRect());
        return from && to
          ? [{ key: `${log.length} ${i}`, what: 'card' in x ? card : x.item, from, to, wait }]
          : [];
      }),
    );
  }, [log, you]);
  useEffect(() => {
    if (flights.length === 0) return;
    const last = Math.max(...flights.map((f) => f.wait));
    const timer = setTimeout(() => setFlights([]), last + LASTS);
    return () => clearTimeout(timer);
  }, [flights]);

  return flights.map(({ key, what, from, to, wait }) => (
    <div
      key={key}
      aria-hidden="true"
      data-flying={what === null ? 'hidden' : typeof what === 'string' ? what : what.item}
      className="motion-move pointer-events-none fixed top-0 left-0 z-40"
      style={{ '--from': middleOf(from), '--to': middleOf(to), animationDelay: `${wait}ms` } as CSSProperties}
    >
      <div className="-translate-1/2 drop-shadow-lg">
        {what === null ? (
          <CardBack className="h-22 w-16 rounded-md" />
        ) : typeof what === 'string' ? (
          <img src={cardArt(what)} alt="" className="w-16 max-w-none rounded-md" />
        ) : (
          <ItemIcon item={what.item} className="size-12 max-w-none" />
        )}
      </div>
    </div>
  ));
}

const middleOf = ({ x, y, width, height }: DOMRect) => `${x + width / 2}px, ${y + height / 2}px`;

/** A phone shows only one of several. */
const find = (attribute: string, value: string): Element | null =>
  [...document.querySelectorAll(`[${attribute}="${value}"]`)].find((x) => x.getClientRects().length > 0) ??
  null;

/** Where an item is or was. `id` finds it where it lies now, which is not where it came from. */
function itemPlace(zone: ItemZone, item: Item, id?: string): Element | null {
  switch (zone.zone) {
    case 'supply':
      return find('data-zone', supplyOf(item));
    case 'ruin':
      return find('data-drop', clearingThing(zone.clearing));
    case 'seat':
      return (
        (id && find('data-item', id)) ||
        find('data-zone', craftedOf(zone.seat)) ||
        find('data-drop', seatSpot(zone.seat))
      );
    case 'box':
      return null;
  }
}

/** The part of the table that stands for this place. */
function placeOf(zone: Zone, you: Seat | null): Element | null {
  switch (zone.zone) {
    case 'deck':
    case 'available':
    case 'pond':
      return find('data-zone', zone.zone);
    case 'discard':
      return find('data-zone', 'discard') ?? find('data-drop', DISCARD);
    case 'hand':
      return (zone.seat === you && find('data-zone', 'hand')) || find('data-drop', seatSpot(zone.seat));
    case 'pile': {
      const { seat, pile } = zone;
      const beside = find('data-zone', pileZone(seat, pile));
      if (beside) return beside;
      return find('data-drop', thingOf({ at: 'pile', seat, pile })) ?? find('data-drop', seatSpot(seat));
    }
    case 'play':
      return find('data-drop', seatSpot(zone.seat));
  }
}
