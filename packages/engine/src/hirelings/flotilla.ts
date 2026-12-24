import type { FrameHandler } from '../core/module.ts';
import type { Seat } from '../core/types.ts';
import { drawCards } from '../rules/cards.ts';
import type { SettingUp } from '../rules/hirelings.ts';
import { inClearing, movePieces } from '../rules/pieces.ts';
import {
  acrossRivers,
  edgeOf,
  isPresent,
  isScorched,
  riverside,
  whatForbidsLeaving,
} from '../rules/queries.ts';
import { dataOf, hireling, ownSeat, pawn, start, whereIs } from './base.ts';
import { battleInEach } from './frames.ts';

const setup: FrameHandler = {
  enter(c, f) {
    const { by, seat } = dataOf<SettingUp>(f);
    const river = riverside(c);
    const both = edgeOf(c).filter((at) => river.includes(at));
    c.ask({
      seat: by,
      kind: 'hirelings.place',
      lawRef: '19.6.3',
      prompt: 'Place the Flotilla in a clearing on the edge of the map and on the river.',
      // A map without such a clearing (our ruling).
      options: (both.length > 0 ? both : river).map((at) => ({
        id: `place:${at}`,
        action: 'place',
        label: 'Place here',
        subject: { type: 'pawn', seat },
        from: { at: 'supply', seat },
        to: inClearing(at),
      })),
      unavailable: [],
    });
  },
  answer(c, f, _d, o) {
    c.pop();
    if (o.to?.at === 'clearing') c.emit({ type: 'pawnPlaced', seat: dataOf<SettingUp>(f).seat, at: o.to });
  },
};

const sail: FrameHandler = {
  enter(c, f) {
    const { seat } = dataOf<{ seat: Seat }>(f);
    const at = whereIs(c, seat);
    if (at === undefined) return c.pop();
    if (f.step === 'cards') {
      c.goto('move');
      for (const x of c.s.seats.keys()) if (isPresent(c, at, x)) drawCards(c, x);
      return;
    }
    if (f.step === 'battle') {
      c.pop();
      return battleInEach(c, seat, [at], true);
    }
    const shores = whatForbidsLeaving(c, seat, at)
      ? []
      : acrossRivers(c, at).filter((x) => !isScorched(c, x));
    if (shores.length === 0) return c.goto('battle');
    c.ask({
      seat,
      kind: 'hirelings.move',
      lawRef: '22.2',
      prompt: 'Move the Flotilla along the river. Then it may battle there.',
      options: [...new Set(shores)].map((to) => ({
        id: `sail:${to}`,
        action: 'sail',
        label: 'Move the Flotilla',
        subject: { type: 'pawn', seat },
        from: inClearing(at),
        to: inClearing(to),
      })),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.from?.at !== 'clearing' || o.to?.at !== 'clearing') throw new Error(`${o.id} is not a move`);
    c.goto('battle');
    movePieces(c, { actor: seat, from: o.from, to: o.to, pieces: [{ seat, kind: 'pawn', count: 1 }] });
  },
};

const MOST_HITS = 3;
export const flotilla = hireling({
  id: 'flotilla',
  pieces: pawn,
  setup: 'flotilla.setup',
  frames: { 'flotilla.setup': setup, 'flotilla.sail': sail },
  hooks: {
    forbidsBattle: (_g, { seat }, who) => who === seat,
    maxRolledHits: () => MOST_HITS,
  },
  controls: [
    {
      phaseAction: {
        phase: 'birdsong',
        at: 'start',
        must: true,
        options: (g, self) =>
          whereIs(g, ownSeat(self)) === undefined ? [] : [start('sail', 'cards, then move and battle')],
        use: (c, self) => c.push('flotilla.sail', 'cards', { seat: ownSeat(self) }),
      },
    },
  ],
});

export const divers = hireling({
  id: 'divers',
  controls: [
    {
      ignoresRule: (g, _self, from, to) => {
        const river = riverside(g);
        return [from, to].some((at) => river.includes(at));
      },
    },
  ],
});
