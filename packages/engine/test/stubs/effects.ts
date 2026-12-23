import type { Ctx, EffectModule, Game, Hooks, Self } from '../../src/index.ts';
import {
  addHits,
  battleOptions,
  clearingsOf,
  discard,
  drawCards,
  enemiesOf,
  handOf,
  ignoreHits,
  inClearing,
  moveOptions,
  payPieces,
  removeAllEnemies,
  rolledAgainst,
  ruledBy,
  score,
  showHand,
  suitsOf,
  takeBattle,
  takeMove,
  takeRandomCard,
  warriorsAt,
} from '../../src/kit.ts';

/* One effect for every kind of hook that a card can have. */

const play = ({ seat }: Self) => ({ zone: 'play', seat }) as const;
const use = (label = 'use') => [{ id: 'use', action: 'use', label }];
const discardSelf = (c: Ctx, self: Self) => discard(c, self.seat, self.card ?? '', play(self));
const pickEnemy = (g: Game, self: Self, fits: (seat: number) => boolean) =>
  enemiesOf(g, self.seat)
    .filter(fits)
    .map((target) => ({ id: `${target}`, action: 'use', label: 'choose', target }));
const lasting = (id: string, hooks: Hooks): EffectModule => ({ id, hooks });
const favor = (suit: 'fox' | 'mouse'): EffectModule => ({
  id: `favor-${suit}`,
  craft: (c, { seat }) =>
    removeAllEnemies(
      c,
      seat,
      clearingsOf(c).filter((at) => suitsOf(c, at).includes(suit)),
    ),
});

export const stubEffects: EffectModule[] = [
  favor('fox'),
  favor('mouse'),
  lasting('sappers', {
    battleAction: {
      when: 'afterRoll',
      options: (_g, { seat }, b) => (b.defender === seat ? use() : []),
      use(c, self, b) {
        discardSelf(c, self);
        addHits(b, self.seat, 1, 'Sappers');
      },
    },
  }),
  lasting('armorers', {
    battleAction: {
      when: 'afterRoll',
      options: (_g, { seat }, b) => (rolledAgainst(b, seat) > 0 ? use() : []),
      use(c, self, b) {
        discardSelf(c, self);
        ignoreHits(b, self.seat, rolledAgainst(b, self.seat));
      },
    },
  }),
  lasting('brutal', {
    battleAction: {
      when: 'afterRoll',
      options: (_g, { seat }, b) => (b.attacker === seat ? use() : []),
      use(c, { seat }, b) {
        addHits(b, seat, 1, 'Brutal Tactics');
        score(c, [{ seat: b.defender, points: 1, reason: 'brutal tactics' }]);
      },
    },
  }),
  lasting('warm-up', {
    battleAction: {
      when: 'beforeRoll',
      options: () => use(),
      use: (_c, { seat }, b) => addHits(b, seat, 1),
    },
  }),
  lasting('scouts', { ignoresAmbush: () => true }),
  lasting('bank', {
    phaseAction: {
      phase: 'birdsong',
      at: 'start',
      options: (g, self) => pickEnemy(g, self, () => true),
      use(c, { seat }, o) {
        drawCards(c, seat);
        drawCards(c, o.target ?? -1);
      },
    },
  }),
  lasting('robbery', {
    phaseAction: {
      phase: 'birdsong',
      at: 'any',
      options: (g, self) => pickEnemy(g, self, (x) => handOf(g, x).length > 0),
      use(c, { seat }, o) {
        const target = o.target ?? -1;
        takeRandomCard(c, target, { zone: 'hand', seat });
        score(c, [{ seat: target, points: 1, reason: 'being robbed' }]);
      },
    },
  }),
  lasting('claim', {
    phaseAction: {
      phase: 'birdsong',
      at: 'any',
      options: () => use(),
      use(c, self) {
        discardSelf(c, self);
        score(c, [{ seat: self.seat, points: ruledBy(c, self.seat).length, reason: 'ruling' }]);
      },
    },
  }),
  lasting('spies', {
    phaseAction: {
      phase: 'daylight',
      at: 'any',
      options: (g, self) => pickEnemy(g, self, () => true),
      use: (c, { seat }, o) => showHand(c, o.target ?? -1, seat),
    },
  }),
  lasting('tax', {
    phaseAction: {
      phase: 'daylight',
      at: 'any',
      options: (g, { seat }) =>
        clearingsOf(g)
          .filter((at) => warriorsAt(g, at, seat) > 0)
          .map((at) => ({ id: at, action: 'use', label: 'tax', from: inClearing(at) })),
      use(c, { seat }, o) {
        payPieces(c, [{ seat, kind: 'warrior', name: 'warrior', count: 1, at: o.id }]);
        drawCards(c, seat);
      },
    },
  }),
  lasting('shoes', {
    phaseAction: {
      phase: 'evening',
      at: 'start',
      options: (g, { seat }) => [...moveOptions(g, seat), ...battleOptions(g, seat)],
      use: (c, { seat }, o, param) =>
        o.action === 'battle' ? takeBattle(c, seat, o) : takeMove(c, seat, o, param),
    },
  }),
];
