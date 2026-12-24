import type { Refused } from '../core/decisions.ts';
import type { Game } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import {
  adjacentTo,
  canPlace,
  clearingsFor,
  clearingsOf,
  hasRivers,
  isScorched,
  mayMove,
  openSlots,
  pieceKind,
  SCORCHED,
  warriorsAt,
  whatForbidsChanges,
  whatForbidsLeaving,
  whatForbidsPlacing,
} from './queries.ts';

/* Why a place that a player might try won't do. Only for the player who is asked, like the options. */

type Why = Pick<Refused, 'reason' | 'lawRef'>;
export const because = (reason: string, lawRef: string): Why => ({ reason, lawRef });

/** Why one more of these can't be placed here, or null if it can. */
export function cannotPlace(g: Game, seat: Seat, piece: string, at: ClearingId): Why | null {
  if (canPlace(g, seat, piece, at)) return null;
  const forbidder = whatForbidsPlacing(g, seat, at);
  return forbidder && !(pieceKind(g, seat, piece) === 'building' && openSlots(g, at) <= 0)
    ? because(`${forbidder.name} stops you from placing pieces there.`, forbidder.lawRef)
    : because('There is no open slot.', '2.2.3');
}

/** Law 17.2.3. Only where `mayChange` says no. */
export const changesForbidden = (g: Game, seat: Seat, at: ClearingId): string =>
  `${whatForbidsChanges(g, seat, at)?.name ?? 'Somebody'} stops you from changing any pieces there.`;

/** Every clearing that `why` has something against, for one action with one piece. */
export const refusedPlaces = (
  g: Game,
  action: string,
  piece: string,
  why: (at: ClearingId) => Why | null,
): Refused[] =>
  clearingsOf(g).flatMap((at) => {
    const no = why(at);
    return no ? [{ action, piece, at, ...no }] : [];
  });

/** Law 4.2, for whoever moves warriors. `from` is why they can't leave a clearing, apart from the shared rules. */
export function refusedMoves(
  g: Game,
  seat: Seat,
  from: (at: ClearingId) => Why | null = () => null,
): Refused[] {
  const action = 'move';
  const refused = clearingsFor(g, seat).flatMap((origin): Refused[] => {
    if (warriorsAt(g, origin, seat) === 0)
      return [{ action, from: origin, ...because('You have no warriors there.', '4.2') }];
    const no = from(origin);
    if (no) return [{ action, from: origin, ...no }];
    const holder = whatForbidsLeaving(g, seat, origin);
    if (holder)
      return [{ action, from: origin, ...because(`${holder.name} stops you from leaving.`, holder.lawRef) }];
    const next = adjacentTo(g, origin, seat);
    const closed = next.filter((at) => !mayMove(g, seat, origin, at));
    if (closed.length === next.length)
      return [
        { action, from: origin, ...because('You rule neither it nor any clearing next to it.', '4.2.1') },
      ];
    const why = because('You must rule the clearing you leave or the one you enter.', '4.2.1');
    const burnt = because('The torch of the Scoundrel lets nothing move in.', SCORCHED.lawRef);
    return closed.map((at) => ({ action, from: origin, at, ...(isScorched(g, at) ? burnt : why) }));
  });
  return [
    ...refused,
    {
      action,
      ...because(
        hasRivers(g, seat)
          ? 'A move goes along one path or river, to the next clearing.'
          : 'A move goes along one path, to the next clearing.',
        '4.2',
      ),
    },
  ];
}
