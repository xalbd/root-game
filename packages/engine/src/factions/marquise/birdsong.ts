import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { placePieces } from '../../rules/pieces.ts';
import { canPlace, inSupply, placesOf } from '../../rules/queries.ts';
import { chosenSpread, countPlaces, type Spread, spreadParam } from './spread.ts';

/** Law 6.4, with as many as there are (1.5.4). */
function produced(g: Game, seat: Seat): { total: number; max: Spread } {
  const sawmills = placesOf(g, seat, 'sawmill').filter((at) => canPlace(g, seat, 'wood', at));
  return { total: Math.min(sawmills.length, inSupply(g, seat, 'wood')), max: countPlaces(sawmills) };
}

export const birdsong: FrameHandler = {
  enter(c) {
    const { seat } = c.s.turn;
    const { total, max } = produced(c, seat);
    const choice = spreadParam(total, max);
    if (!choice.param) return place(c, seat, chosenSpread(total, max, undefined));
    c.ask({
      seat,
      kind: 'marquise.wood',
      lawRef: '6.4',
      prompt: `You have only ${total} wood left. Choose ${total === 1 ? 'the sawmill that gets' : 'which sawmills get'} it.`,
      options: [
        {
          id: 'place',
          action: 'placeWood',
          label: 'Place wood',
          subject: { type: 'piece', seat, kind: 'token', name: 'wood' },
          from: { at: 'supply', seat },
          ...choice,
        },
      ],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, _o, param) {
    const { total, max } = produced(c, seat);
    place(c, seat, chosenSpread(total, max, param));
  },
};

function place(c: Ctx, seat: Seat, wood: Spread) {
  c.pop();
  for (const [at, count] of Object.entries(wood)) placePieces(c, seat, 'wood', at, count);
}
