import type { FrameHandler, Game } from '../core/module.ts';
import type { Seat } from '../core/types.ts';
import { ruleAfter } from '../rules/actions.ts';
import { placeAmong, type SettingUp } from '../rules/hirelings.ts';
import { inClearing, movePieces } from '../rules/pieces.ts';
import { doesRule, edgeOf, mayMove, ruledBy, stepsFrom, warriorsAt } from '../rules/queries.ts';
import { score } from '../rules/score.ts';
import { dataOf, hireling, ownSeat, placesWith, start, warriors } from './base.ts';
import { battleInEach } from './frames.ts';

const COUNT = 5;
const gather = (by: Seat, seat: Seat) => ({
  by,
  hireling: seat,
  group: { warrior: COUNT },
  times: 1,
  prompt: 'Place all five Dynasty warriors in a clearing on the edge of the map.',
});

/** They are always together, since they only ever move all at once. */
const act: FrameHandler = {
  enter(c, f) {
    const { seat } = dataOf<{ seat: Seat }>(f);
    const [at] = placesWith(c, seat);
    switch (f.step) {
      case 'start':
        if (at === undefined) {
          c.goto('fight');
          return placeAmong(c, { ...gather(seat, seat), among: edgeOf(c) });
        }
        return c.goto(doesRule(c, seat, at) ? 'move' : 'twice');
      case 'move': {
        const count = at === undefined ? 0 : warriorsAt(c, at, seat);
        const options = marches(c, seat);
        // Nowhere to go, so they only battle.
        if (options.length === 0) return c.goto('fight');
        return c.ask({
          seat,
          kind: 'hirelings.move',
          lawRef: '22.2',
          prompt: `Move all ${count} Dynasty warriors. Then they battle there.`,
          options,
          unavailable: [],
        });
      }
      case 'twice':
      case 'fight':
        c.goto(f.step === 'twice' ? 'fight' : 'over');
        return at === undefined ? undefined : battleInEach(c, seat, [at]);
      default:
        return c.pop();
    }
  },
  answer(c, _f, { seat }, o) {
    if (o.from?.at !== 'clearing' || o.to?.at !== 'clearing') throw new Error(`${o.id} is not a move`);
    c.goto('fight');
    const count = warriorsAt(c, o.from.clearing, seat);
    movePieces(c, { actor: seat, from: o.from, to: o.to, pieces: [{ seat, kind: 'warrior', count }] });
  },
};
const marches = (g: Game, seat: Seat) =>
  placesWith(g, seat).flatMap((from) =>
    stepsFrom(g, from, seat)
      .filter((to) => mayMove(g, seat, from, to))
      .map((to) => ({
        id: `move:${from}:${to}`,
        action: 'move',
        label: 'Move them all',
        subject: { type: 'warrior' as const, seat },
        from: inClearing(from),
        to: inClearing(to),
        ...ruleAfter(g, seat, from, to),
      })),
  );

export const dynasty = hireling({
  id: 'dynasty',
  pieces: warriors(COUNT),
  setup: 'dynasty.setup',
  frames: {
    'dynasty.setup': {
      enter(c, f) {
        const { seat, by } = dataOf<SettingUp>(f);
        c.pop();
        placeAmong(c, { ...gather(by, seat), among: edgeOf(c), lawRef: '19.6.3' });
      },
    },
    'dynasty.act': act,
  },
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options(g, self) {
          const [at] = placesWith(g, ownSeat(self));
          if (at === undefined) return [start('act', 'place all five and battle')];
          return [start('act', doesRule(g, ownSeat(self), at) ? 'move them all and battle' : 'battle twice')];
        },
        use: (c, self) => c.push('dynasty.act', 'start', { seat: ownSeat(self) }),
      },
    },
  ],
});

const PER_POINT = 3;
export const nobles = hireling({
  id: 'nobles',
  controls: [
    {
      winsRuleTies: () => true,
      phaseAction: {
        phase: 'birdsong',
        at: 'start',
        must: true,
        options(g, { seat }) {
          const points = Math.floor(ruledBy(g, seat).length / PER_POINT);
          return points > 0
            ? [{ ...start('score', `score ${points === 1 ? '1 point' : `${points} points`}`), points }]
            : [];
        },
        use(c, { seat }) {
          const points = Math.floor(ruledBy(c, seat).length / PER_POINT);
          score(c, [{ seat, points, reason: 'the Bluebird Nobles' }]);
        },
      },
    },
  ],
});
