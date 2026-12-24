import type {
  FactionEvent,
  PublicEvent,
  RiverfolkEvent,
  RiverfolkSummary,
  Seat,
  SeatView,
  Service,
  Suit,
} from '@root/engine';
import { count, join } from '../../lib/names.ts';
import type { Words } from '../types.ts';

export const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];
export const POSTS = { fox: 'post-fox', rabbit: 'post-rabbit', mouse: 'post-mouse' } as const;
/** What they are called on the board, and in a sentence. */
export const SERVICE_LABELS: Record<Service, string> = {
  card: 'Hand card',
  boats: 'Riverboats',
  mercenaries: 'Mercenaries',
};
const IN_TEXT: Record<Service, string> = { ...SERVICE_LABELS, card: 'a hand card' };

/** What a buyer gets for it (Law 11.2.7). */
export const SERVICE_EFFECTS: Record<Service, string> = {
  card: 'take a card of your choice from their hand.',
  boats: 'rivers are paths for you until the end of your turn.',
  mercenaries:
    'in Daylight and Evening, their warriors rule and battle for you as if they were yours, and share the hits.',
};

export function sentence(event: FactionEvent, { seat, player }: Words): string {
  const e = event as RiverfolkEvent;
  if (e.type === 'costSet') return `${seat} set the cost of ${IN_TEXT[e.service]} to ${e.cost}.`;
  return `${player(e.by)} bought ${IN_TEXT[e.service]} from ${seat} for ${e.cost}.`;
}

type Kept = Extract<PublicEvent, { type: 'warriorsKept' }>;
const PAYMENTS = 'payments';
const FUNDS = 'funds';
const COMMITTED = 'committed';

/** Warriors that go from one box of the board to another, or come from their players or go back to them. */
export function kept(events: Kept[], { seat, player }: Words, previous?: PublicEvent): string | null {
  const [first] = events;
  if (!first) return null;
  const total = events.reduce((n, e) => n + e.count, 0);
  const of = new Map<Seat, number>();
  for (const e of events) of.set(e.owner, (of.get(e.owner) ?? 0) + e.count);
  const others = [...of].filter(([owner]) => owner !== first.seat);
  if (first.from === null) {
    // The line about what was bought says it.
    if (previous?.type === 'faction') return null;
    return `${seat} put ${count(total, 'warrior')} into ${first.to === PAYMENTS ? 'Payments' : 'their funds'}.`;
  }
  if (first.to === FUNDS) return `${seat} moved ${count(total, 'warrior')} into Funds.`;
  if (first.to === null) {
    const back = [...of].map(
      ([owner, n]) => `${count(n, 'fund')} to ${owner === first.seat ? 'their own supply' : player(owner)}`,
    );
    return `${seat} returned ${join(back)}.`;
  }
  const [only] = others;
  const whose =
    only && of.size === 1
      ? ` (${player(only[0])}'s)`
      : others.length > 0
        ? ` (${join(others.map(([owner, n]) => `${n} of ${player(owner)}`))})`
        : '';
  return `${seat} committed ${count(total, 'fund')}${first.to === COMMITTED ? '' : ' to craft'}${whose}.`;
}

/** What they score in their next Birdsong if nothing changes, or null without a trade post on the map (Law 11.4.2). */
export function dividends({ boxes, summary }: SeatView): number | null {
  const { posts } = summary as RiverfolkSummary;
  if (SUITS.every((suit) => posts[suit].empty === posts[suit].gone)) return null;
  const funds = Object.values(boxes?.[FUNDS] ?? {}).reduce((n, x) => n + x, 0);
  return Math.floor(funds / 2);
}
