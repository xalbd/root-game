import type { Ctx, FrameHandler, Game, Removal, Trigger } from '../../core/module.ts';
import type { ClearingId, Location, Seat } from '../../core/types.ts';
import { drawCards } from '../../rules/cards.ts';
import { placePieces } from '../../rules/pieces.ts';
import { at, canPlace, forestsAt, inSupply, isEnemy, placeName } from '../../rules/queries.ts';
import { ACCLAIM } from './board.ts';
import { hasAcclaim, isActing, placeSkunks } from './state.ts';

/** Law 18.2.3: one in each clearing, and none in forests. */
export const canAcclaim = (g: Game, seat: Seat, place: Location): boolean =>
  place.at === 'clearing' &&
  !hasAcclaim(g, seat, place) &&
  inSupply(g, seat, ACCLAIM) > 0 &&
  canPlace(g, seat, ACCLAIM, place.clearing);

export function placeAcclaim(c: Ctx, seat: Seat, place: Location) {
  if (place.at !== 'clearing' || !canAcclaim(c, seat, place)) return;
  placePieces(c, seat, ACCLAIM, place.clearing);
  // 23.7.2
  if (!isActing(c, seat, 'adventurer') || !at(c, place.clearing).ruin) return;
  c.emit({ type: 'named', seat, name: 'Adventurer' });
  drawCards(c, seat);
}

type Flight = { seat: Seat; by: Seat; from: ClearingId };
/** Law 18.2.7. */
export const flights = (g: Game, seat: Seat, { pieces }: Removal): Trigger[] =>
  pieces
    .filter((p) => p.seat === seat && p.name === ACCLAIM && isEnemy(g, seat, p.by))
    .map((p) => ({
      because: seat,
      kind: 'knaves.flight',
      step: 'ask',
      data: { seat, by: p.by, from: p.at } satisfies Flight,
      label: `Run Away from ${placeName(g, p.at)}`,
    }));

export const flight: FrameHandler = {
  enter(c, f) {
    const { seat, by, from } = f.data as Flight;
    const forests = forestsAt(c, from);
    const [only] = forests;
    if (only === undefined || inSupply(c, seat, 'warrior') === 0) return c.pop();
    if (forests.length === 1) {
      c.pop();
      return flee(c, seat, only);
    }
    c.ask({
      seat: by,
      kind: 'knaves.flight',
      lawRef: '18.2.7',
      prompt: `You removed acclaim in ${placeName(c, from)}. Choose the forest where a Skunk appears.`,
      options: forests.map((forest) => ({
        id: `forest:${forest}`,
        action: 'placeSkunk',
        label: 'Place a Skunk',
        subject: { type: 'warrior', seat },
        from: { at: 'supply', seat },
        to: { at: 'forest', forest },
      })),
      unavailable: [],
    });
  },
  answer(c, f, _d, o) {
    if (o.to?.at !== 'forest') throw new Error(`${o.id} is not a forest`);
    c.pop();
    flee(c, (f.data as Flight).seat, o.to.forest);
  },
};
function flee(c: Ctx, seat: Seat, forest: string) {
  c.emit({ type: 'named', seat, name: 'Run Away' });
  placeSkunks(c, seat, { at: 'forest', forest });
}
