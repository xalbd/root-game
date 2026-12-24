import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game, Removal, Trigger } from '../../core/module.ts';
import type { ClearingId, Json, Seat } from '../../core/types.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { canPlace, inSupply, isEnemy, placeName } from '../../rules/queries.ts';
import { CLOSED, GOVERNING, LOYALIST_LIMIT, LOYALISTS, loyalistsOf } from './board.ts';

const keep = (c: Ctx, seat: Seat, count: number, from: string | null, to: string | null) => {
  if (count > 0) c.emit({ type: 'warriorsKept', seat, owner: seat, count, from, to });
};

/** How many more there is room for and warriors to fill it with (Law 17.2.1). */
export const roomFor = (g: Game, seat: Seat): number =>
  Math.min(LOYALIST_LIMIT - loyalistsOf(g, seat), inSupply(g, seat, 'warrior'));
/** As many as there is room for (Law 1.5.4). */
export const gainLoyalists = (c: Ctx, seat: Seat, count: number) =>
  keep(c, seat, Math.min(count, roomFor(c, seat)), null, LOYALISTS);

export const releaseLoyalist = (c: Ctx, seat: Seat) => keep(c, seat, 1, LOYALISTS, null);

/** Placing Loyalists in a clearing, or nothing if there are none. */
export function loyalistOption(g: Game, seat: Seat, at: ClearingId): Option[] {
  const max = loyalistsOf(g, seat);
  if (max === 0 || !canPlace(g, seat, 'warrior', at)) return [];
  return [
    {
      id: 'loyalists',
      action: 'placeLoyalists',
      label: 'Place Loyalists',
      subject: { type: 'warrior', seat },
      from: { at: 'box', seat, box: LOYALISTS },
      to: inClearing(at),
      param: { type: 'count', min: 1, max },
    },
  ];
}
export function placeLoyalists(c: Ctx, seat: Seat, at: ClearingId, param: Json | undefined) {
  const count = Number(param);
  keep(c, seat, count, LOYALISTS, null);
  placePieces(c, seat, 'warrior', at, count);
}

type Entreated = { seat: Seat; at: ClearingId };
/** Law 17.2.4: what the Council gets for an assembly that was closed. */
export const entreated: FrameHandler = {
  enter(c, f) {
    const { seat, at } = f.data as Entreated;
    const place = loyalistOption(c, seat, at);
    const canGain = roomFor(c, seat) > 0;
    if (place.length === 0) {
      // Nobody has to wait for an answer that is clear. Loyalists can go back at any time (17.2.1).
      c.pop();
      return gainLoyalists(c, seat, 1);
    }
    c.ask({
      seat,
      kind: 'council.entreated',
      lawRef: '17.2.4',
      prompt: `Your assembly in ${placeName(c, at)} was closed. ${
        canGain ? 'Place Loyalists there, or gain one?' : 'Place Loyalists there?'
      }`,
      options: [
        ...place,
        ...(canGain ? [{ id: 'gain', action: 'gainLoyalist', label: 'Gain a Loyalist' }] : []),
        ...(canGain ? [] : [{ id: 'decline', action: 'decline', label: 'Do neither' }]),
      ],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o, param) {
    const { at } = f.data as Entreated;
    c.pop();
    if (o.action === 'gainLoyalist') gainLoyalists(c, seat, 1);
    if (o.action === 'placeLoyalists') placeLoyalists(c, seat, at, param);
  },
};

type Loss = { seat: Seat; count: number };
/** Law 17.2.2: one Loyalist for each assembly that an enemy removes. */
export function lossesOf(g: Game, seat: Seat, { pieces }: Removal): Trigger[] {
  const count = pieces
    .filter((p) => p.seat === seat && (p.name === CLOSED || p.name === GOVERNING) && isEnemy(g, seat, p.by))
    .reduce((n, p) => n + p.count, 0);
  if (count === 0 || loyalistsOf(g, seat) === 0) return [];
  const data: Loss = { seat, count };
  return [
    {
      because: seat,
      kind: 'council.loss',
      step: 'lose',
      data,
      label: 'The Council loses a Loyalist',
      independent: true,
    },
  ];
}
export const loss: FrameHandler = {
  enter(c, f) {
    const { seat, count } = f.data as Loss;
    c.pop();
    keep(c, seat, Math.min(count, loyalistsOf(c, seat)), LOYALISTS, null);
  },
};
