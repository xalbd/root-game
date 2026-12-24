import type { Option } from '../../core/decisions.ts';
import type { EffectModule, Game } from '../../core/module.ts';
import type { ClearingSuit, Seat } from '../../core/types.ts';
import {
  battleOptions,
  getCard,
  handOf,
  matchesSuit,
  moveOptions,
  spend,
  subjectCard,
  suitsOf,
  takeBattle,
  takeMove,
} from '../../kit.ts';
import { consequence, helperNote } from '../../rules/cards.ts';
import { cardOf } from '../shared.ts';

/** Once in Daylight, spend this or a card of the suit to battle in or move from a clearing of it. */
export function squires(suit: ClearingSuit): EffectModule {
  const id = `${suit}-squires`;
  const name = `${suit.charAt(0).toUpperCase()}${suit.slice(1)} Squires`;
  const deeds = (g: Game, seat: Seat) => {
    const isHere = (at: string) => suitsOf(g, at).includes(suit);
    // From a clearing, so not out of a forest.
    return [...moveOptions(g, seat, isHere), ...battleOptions(g, seat, isHere)];
  };
  return {
    id,
    frames: {
      [id]: {
        enter(c, f) {
          const { seat } = f.data as { seat: Seat };
          const options = deeds(c, seat);
          if (options.length === 0) return c.pop();
          c.ask({
            seat,
            kind: id,
            lawRef: '4.1.3',
            prompt: `${name}: move from a ${suit} clearing, or battle in one.`,
            options,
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
        options(g, self) {
          const { seat } = self;
          if (deeds(g, seat).length === 0) return [];
          const own = cardOf(self);
          // This card can always be spent, so being asked tells nothing about the hand.
          return [own, ...handOf(g, seat).filter((card) => matchesSuit(g, card, suit))].map(
            (card): Option => ({
              id: card,
              action: 'use',
              label: `Spend ${card === own ? 'this card' : getCard(card).name} to move or battle`,
              subject: { type: 'card', card },
              from: { at: card === own ? 'play' : 'hand', seat },
              to: { at: 'discard' },
              ...consequence(helperNote(g, seat, card, [suit])),
            }),
          );
        },
        use(c, self, o) {
          const card = subjectCard(o);
          const { seat } = self;
          c.push(id, 'ask', { seat });
          spend(c, seat, card, [suit], { zone: card === self.card ? 'play' : 'hand', seat });
        },
      },
    },
  };
}
