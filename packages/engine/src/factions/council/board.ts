import type { Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { seatOf } from '../../rules/hooks.ts';
import { clearingsOf, doesRule, enemiesOf, piecesAt, tokensAt } from '../../rules/queries.ts';

/** The two sides of one token (Law 17.2.2). */
export const CLOSED = 'assembly';
export const GOVERNING = 'governing';
export const ASSEMBLY_COUNT = 6;
/** Which spaces of the Assemblies track show a card once they are empty, from the left (Law 17.6.2). */
export const CARD_SPACES = [false, true, false, true, false, true];

/** Warriors on the player board (Law 17.2.1). */
export const LOYALISTS = 'loyalists';
export const LOYALIST_LIMIT = 4;

/** Law 17.6.4, by the number of assemblies. */
const OVERSEE = [0, 1, 2, 2, 3, 4, 4];

export const isGoverning = (g: Game, seat: Seat, at: ClearingId): boolean =>
  tokensAt(g, at, seat, GOVERNING) > 0;
export const hasAssembly = (g: Game, seat: Seat, at: ClearingId): boolean =>
  isGoverning(g, seat, at) || tokensAt(g, at, seat, CLOSED) > 0;
export const assembliesOf = (g: Game, seat: Seat): ClearingId[] =>
  clearingsOf(g).filter((at) => hasAssembly(g, seat, at));
export const governingOf = (g: Game, seat: Seat): ClearingId[] =>
  clearingsOf(g).filter((at) => isGoverning(g, seat, at));
export const assembliesLeft = (g: Game, seat: Seat): number => ASSEMBLY_COUNT - assembliesOf(g, seat).length;

export const loyalistsOf = (g: Game, seat: Seat): number => seatOf(g, seat).boxes?.[LOYALISTS]?.[seat] ?? 0;
/** Law 17.6.2. */
export const cardsShowing = (g: Game, seat: Seat): number =>
  CARD_SPACES.slice(0, assembliesOf(g, seat).length).filter(Boolean).length;

/** Law 17.6.4: enemy buildings or tokens in the same clearing. */
export const overseesAnyone = (g: Game, seat: Seat, at: ClearingId): boolean =>
  enemiesOf(g, seat).some((enemy) => piecesAt(g, at, enemy).some((p) => p.kind !== 'warrior'));
const pointsFor = (g: Game, seat: Seat, governing: ClearingId[]): number =>
  OVERSEE[governing.filter((at) => overseesAnyone(g, seat, at)).length] ?? 0;
/** What Evening would score as things stand, once every assembly that they rule is governing (Law 17.6.3). */
export const pointsAhead = (g: Game, seat: Seat): number =>
  pointsFor(
    g,
    seat,
    assembliesOf(g, seat).filter((at) => isGoverning(g, seat, at) || doesRule(g, seat, at)),
  );
export const pointsNow = (g: Game, seat: Seat): number => pointsFor(g, seat, governingOf(g, seat));
