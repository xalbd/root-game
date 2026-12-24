import type { FactionId, PublicEvent, Seat, Zone } from '@root/engine';
import { factionUi } from '../factions/index.ts';

type FactionOf = (seat: Seat) => FactionId;
type PileZone = Extract<Zone, { zone: 'pile' }>;

/** Whether a faction's pile is where everybody's discarded cards go (Law 10.2.6). */
export const isDiscardPile = ({ seat, pile }: PileZone, faction: FactionOf): boolean =>
  factionUi(faction(seat)).discards === pile;

/**
 * Discarded or spent, wherever such cards go in this game. Dominance cards go beside the map (Law 3.3.3), and frog
 * cards to the Pond (16.2.3).
 */
export const isDiscarded = (
  e: PublicEvent,
  faction: FactionOf,
): e is Extract<PublicEvent, { type: 'cardMoved' }> =>
  e.type === 'cardMoved' &&
  (e.to.zone === 'discard' ||
    e.to.zone === 'available' ||
    e.to.zone === 'pond' ||
    (e.to.zone === 'pile' && isDiscardPile(e.to, faction)));
