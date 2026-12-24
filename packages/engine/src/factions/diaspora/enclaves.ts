import type { Option, Subject } from '../../core/decisions.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { canPlace, clearingsOf, mayChange } from '../../rules/queries.ts';
import { musterIn } from '../muster.ts';
import { hasEnclave, isPeaceful, MILITANT, militantOf, PEACEFUL, peacefulOf } from './board.ts';

export const enclave = (seat: Seat, name: string): Subject => ({ type: 'piece', seat, kind: 'token', name });

/** Turn an enclave over. */
export function turnOver(c: Ctx, seat: Seat, at: ClearingId, by = seat) {
  const [from, to] = isPeaceful(c, seat, at) ? [PEACEFUL, MILITANT] : [MILITANT, PEACEFUL];
  c.emit({ type: 'tokenTurned', seat, at: inClearing(at), from, to, ...(by !== seat && { by }) });
}

/** A warrior in each of these clearings, as far as they go. */
export const oneIn = (c: Ctx, seat: Seat, places: ClearingId[], lawRef: string) =>
  musterIn(c, 'diaspora.muster', { seat, places: Object.fromEntries(places.map((at) => [at, 1])), lawRef });
/** Law 16.4.2.1 and 16.5.2. */
export const atMilitant = (c: Ctx, seat: Seat, lawRef: string) => oneIn(c, seat, militantOf(c, seat), lawRef);

/** Peaceful enclaves that `who` can turn Militant, and clearings where a Militant one can go. */
export function militantOptions(
  g: Game,
  { seat, who, action, where }: { seat: Seat; who: Seat; action: string; where: (at: ClearingId) => boolean },
): Option[] {
  const subject = enclave(seat, MILITANT);
  return [
    ...peacefulOf(g, seat)
      .filter((at) => mayChange(g, who, at))
      .map(
        (at): Option => ({
          id: `${action}:${at}`,
          action,
          label: 'Turn this enclave Militant',
          subject: enclave(seat, PEACEFUL),
          to: inClearing(at),
        }),
      ),
    ...clearingsOf(g)
      .filter(
        (at) =>
          !hasEnclave(g, seat, at) && where(at) && canPlace(g, seat, MILITANT, at) && mayChange(g, who, at),
      )
      .map(
        (at): Option => ({
          id: `${action}:${at}`,
          action,
          label: 'Place a Militant enclave',
          subject,
          from: { at: 'supply', seat },
          to: inClearing(at),
        }),
      ),
  ];
}
/** Carry out a choice from `militantOptions`. */
export function takeMilitant(c: Ctx, seat: Seat, o: Option) {
  if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no clearing`);
  const at = o.to.clearing;
  if (isPeaceful(c, seat, at)) turnOver(c, seat, at);
  else placePieces(c, seat, MILITANT, at);
}
