import type { Crafter, EffectModule, FrameHandler, Game } from '../../core/module.ts';
import type { CardId, Seat, Suit } from '../../core/types.ts';
import { diasporaIn, peacefulIn, SUITS } from '../../factions/diaspora/board.ts';
import {
  addHits,
  craftCard,
  craftOptions,
  discard,
  doesRule,
  getCard,
  handOf,
  mayChange,
  score,
  seatOf,
  suitsOf,
} from '../../kit.ts';

const LAW = '16.2.2';

/** Whoever has it can use the Diaspora's enclaves, once each, whether or not the Diaspora did. */
function laborers(suit: Suit): EffectModule {
  const id = `${suit}-laborers`;
  const kind = `frogs.${id}`;
  const crafters = (g: Game, seat: Seat): Crafter[] => {
    const diaspora = diasporaIn(g);
    if (diaspora === null) return [];
    return peacefulIn(g, diaspora, suit)
      .filter((at) => mayChange(g, seat, at))
      .map((at) => ({ id: `${id}:${at}:0`, suits: suitsOf(g, at), at }))
      .filter((x) => !g.s.turn.activated.includes(x.id));
  };
  const frame: FrameHandler = {
    enter(c, f) {
      const { seat } = f.data as { seat: Seat };
      const ready = crafters(c, seat);
      if (ready.length === 0 || handOf(c, seat).length === 0) return c.pop();
      const { options, unavailable } = craftOptions(c, seat, ready);
      c.ask({
        seat,
        kind,
        lawRef: LAW,
        prompt: `Craft with the Peaceful enclaves in ${suit} clearings, also if they have crafted before.`,
        options: [...options, { id: 'done', action: 'done', label: 'Craft no more with them' }],
        unavailable,
      });
    },
    answer(c, _f, { seat }, o) {
      if (o.action === 'craft') craftCard(c, seat, o, crafters(c, seat));
      else c.pop();
    },
  };
  return {
    id,
    frames: { [kind]: frame },
    hooks: {
      phaseAction: {
        phase: 'evening',
        at: 'start',
        options: (g, { seat }) =>
          crafters(g, seat).length > 0 && handOf(g, seat).length > 0
            ? [{ id: 'use', action: 'use', label: `Craft with Peaceful enclaves in ${suit} clearings` }]
            : [],
        use: (c, { seat }) => c.push(kind, 'ask', { seat }),
      },
    },
  };
}

export const companions: EffectModule = { id: 'companions', hooks: { frogsAreWild: true } };

export const frogPartisans: EffectModule = {
  id: 'frog-partisans',
  hooks: {
    battleAction: {
      when: 'afterRoll',
      options: (g, _self, b) =>
        suitsOf(g, b.at).includes('frog')
          ? [
              {
                id: 'use',
                action: 'use',
                label: 'Deal an extra hit, then discard all your cards except frogs',
              },
            ]
          : [],
      use(c, { seat }, b) {
        addHits(b, seat, 1, 'Frog Partisans');
        for (const card of [...handOf(c, seat)]) if (getCard(card).suit !== 'frog') discard(c, seat, card);
      },
    },
  },
};

const ADVOCATES = 'frogs.advocates';
type Advocacy = { seat: Seat; card: CardId };
const worth = (g: Game, seat: Seat, suit: Suit): number => {
  const diaspora = diasporaIn(g);
  if (diaspora === null) return 0;
  return peacefulIn(g, diaspora, suit).filter((at) => doesRule(g, seat, at)).length;
};
export const advocates: EffectModule = {
  id: 'advocates',
  frames: {
    [ADVOCATES]: {
      enter(c, f) {
        const { seat, card } = f.data as Advocacy;
        const best = SUITS.some((suit) => worth(c, seat, suit) > 0);
        // Without any points there is nothing to choose, but the card goes all the same.
        if (!best || seatOf(c, seat).victory.type !== 'points') {
          c.pop();
          return discard(c, seat, card, { zone: 'play', seat });
        }
        c.ask({
          seat,
          kind: ADVOCATES,
          lawRef: LAW,
          prompt:
            'Advocates: score a point for each Peaceful enclave that you rule in clearings of one suit.',
          options: SUITS.map((suit) => ({
            id: suit,
            action: `advocate-${suit}`,
            label: `${suit.charAt(0).toUpperCase()}${suit.slice(1)} clearings`,
            points: worth(c, seat, suit),
          })),
          unavailable: [],
        });
      },
      answer(c, f, _d, o) {
        const { seat, card } = f.data as Advocacy;
        c.pop();
        const points = worth(c, seat, o.id as Suit);
        discard(c, seat, card, { zone: 'play', seat });
        score(c, [{ seat, points, reason: 'Advocates' }]);
      },
    },
  },
  hooks: {
    onTurnStart: (_g, { seat, card }, who) =>
      who === seat && card
        ? [
            {
              because: seat,
              kind: ADVOCATES,
              step: 'ask',
              data: { seat, card } satisfies Advocacy,
              label: 'Advocates',
            },
          ]
        : [],
  },
};

export const allLaborers = SUITS.map(laborers);
