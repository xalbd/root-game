import type { FrameHandler, LandmarkModule } from '../core/module.ts';
import type { Seat } from '../core/types.ts';
import { battleIn } from '../rules/inBattle.ts';
import { areBack, inClearing, placePieces } from '../rules/pieces.ts';
import { canPlace, inSupply, placeName, suitsOf } from '../rules/queries.ts';
import { landmarkAt } from './place.ts';

const ID = 'mousehold';
type Lost = { seat: Seat; from: string; count: number; removal: number };

const refuge: FrameHandler = {
  enter(c, f) {
    const { seat, from, count, removal } = f.data as Lost;
    const at = landmarkAt(c, ID);
    const n = Math.min(count, inSupply(c, seat, 'warrior'));
    if (at === undefined || n === 0 || areBack(c, seat, removal) || !canPlace(c, seat, 'warrior', at))
      return c.pop();
    const them = n === 1 ? 'the warrior' : `the ${n} warriors`;
    c.ask({
      seat,
      kind: 'landmark.mousehold',
      lawRef: '24',
      prompt: `Place ${them} you just lost in ${placeName(c, from)} at Mousehold?`,
      options: [
        {
          id: 'place',
          action: 'refuge',
          label: `Place ${n === 1 ? '1 warrior' : `${n} warriors`} at Mousehold`,
          to: inClearing(at),
        },
        { id: 'decline', action: 'decline', label: 'Leave them in the supply' },
      ],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o) {
    const { count, removal } = f.data as Lost;
    c.pop();
    if (o.action === 'decline' || o.to?.at !== 'clearing') return;
    c.emit({ type: 'named', seat, name: 'Mousehold' });
    placePieces(c, seat, 'warrior', o.to.clearing, count);
    c.emit({ type: 'warriorsReturned', seat, removal });
  },
};

/**
 * Warriors that come back need not go to the supply first, so those that others keep are left out: a defending Cult's
 * become acolytes (Law 10.2.3).
 */
export const mousehold: LandmarkModule = {
  id: ID,
  hooks: {
    onRemoved(g, { seat }, { cause, pieces, id }) {
      const at = landmarkAt(g, ID);
      const lost = pieces.filter(
        (p) => p.seat === seat && p.name === 'warrior' && p.at !== at && suitsOf(g, p.at).includes('mouse'),
      );
      const from = lost[0]?.at;
      const count = lost.reduce((n, p) => n + p.count, 0);
      if (cause !== 'battle' || at === undefined || from === undefined) return [];
      if (
        g.rules.factions[g.s.seats[seat]?.faction ?? '']?.hooks?.keepsFallen &&
        battleIn(g)?.defender === seat
      )
        return [];
      const data: Lost = { seat, from, count, removal: id };
      return [
        {
          because: seat,
          kind: 'landmark.mousehold',
          step: 'ask',
          data,
          label: 'Mousehold (warriors may go there)',
        },
      ];
    },
  },
  frames: { 'landmark.mousehold': refuge },
};
