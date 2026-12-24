import type { EffectModule, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { battleOptions, craftedItems, moveOptions, takeBattle, takeMove } from '../../kit.ts';

const FRAME = 'league-of-adventurous-mice';
const deeds = (g: Game, seat: Seat) => [...moveOptions(g, seat), ...battleOptions(g, seat)];

export const league: EffectModule = {
  id: FRAME,
  frames: {
    [FRAME]: {
      enter(c, f) {
        const { seat } = f.data as { seat: Seat };
        c.ask({
          seat,
          kind: FRAME,
          lawRef: '4.1.3',
          prompt: 'League of Adventurous Mice: move or battle.',
          options: deeds(c, seat),
          unavailable: [],
        });
      },
      answer(c, f, _d, o, param) {
        const { seat } = f.data as { seat: Seat };
        c.pop();
        if (o.action === 'battle') takeBattle(c, seat, o);
        else takeMove(c, seat, o, param);
      },
    },
  },
  hooks: {
    phaseAction: {
      phase: 'daylight',
      at: 'any',
      options(g, { seat }) {
        const ready = craftedItems(g, seat).filter((x) => !x.exhausted);
        if (ready.length === 0 || deeds(g, seat).length === 0) return [];
        const kinds = [...new Map(ready.map((x) => [x.item, x])).values()];
        return kinds.map(({ id, item }) => ({
          id,
          action: 'use',
          label: `Exhaust the ${item} to move or battle`,
          subject: { type: 'item', id, item },
          from: { at: 'items', seat },
        }));
      },
      use(c, { seat }, o) {
        if (o.subject?.type !== 'item') throw new Error(`${o.id} is not an item`);
        c.emit({ type: 'itemsChanged', seat, ids: [o.subject.id], exhausted: true });
        c.push(FRAME, 'ask', { seat });
      },
    },
  },
};
