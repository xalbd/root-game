import type { Option } from '../../core/decisions.ts';
import type { EffectModule } from '../../core/module.ts';
import type { CardId, Seat } from '../../core/types.ts';
import { getCard, seatOf, subjectCard } from '../../kit.ts';
import { some } from '../../rules/hooks.ts';
import { cardOf, discardSelf } from '../shared.ts';

const FRAME = 'brazen-demagogue';

/** As cards are named in the log. */
const titled = (suit: string) => suit.charAt(0).toUpperCase() + suit.slice(1);

export const brazenDemagogue: EffectModule = {
  id: FRAME,
  frames: {
    [FRAME]: {
      enter(c, f) {
        const { seat } = f.data as { seat: Seat; card: CardId };
        // A coalition is all that a Vagabond can use one for (Law 9.2.8).
        const mayActivate =
          seatOf(c, seat).victory.type === 'points' && !some(c, seat, (h) => h.formsCoalitions);
        const options = c.s.available.flatMap((card): Option[] => {
          const { name, suit } = getCard(card);
          const base = { subject: { type: 'card', card }, from: { at: 'available' } } as const;
          return [
            {
              ...base,
              id: `take:${card}`,
              action: 'takeDominance',
              label: `Take ${name} (${titled(suit)})`,
              to: { at: 'hand', seat },
            },
            ...(mayActivate
              ? [
                  {
                    ...base,
                    id: `activate:${card}`,
                    action: 'activateDominance',
                    label: `Activate ${name} (${titled(suit)}) and go on scoring`,
                    to: { at: 'play' as const, seat },
                    consequences: ['You go on scoring points, and 30 points still win.'],
                  },
                ]
              : []),
          ];
        });
        if (options.length === 0) return c.pop();
        c.ask({
          seat,
          kind: FRAME,
          lawRef: '3.3',
          prompt: 'Brazen Demagogue: take a dominance card.',
          options,
          unavailable: [],
        });
      },
      answer(c, f, { seat }, o) {
        c.pop();
        const card = subjectCard(o);
        const activates = o.action === 'activateDominance';
        const zone = activates ? 'play' : 'hand';
        c.emit({ type: 'cardMoved', card, from: { zone: 'available' }, to: { zone, seat } });
        if (activates) {
          const victory = { type: 'dominance', card, suit: getCard(card).suit, keepsScore: true } as const;
          c.emit({ type: 'victoryChanged', seat, victory });
        }
        discardSelf(c, f.data as { seat: Seat; card: CardId });
      },
    },
  },
  hooks: {
    onPhaseEnd: (g, self, phase) =>
      phase === 'evening' && g.s.available.length > 0
        ? [
            {
              because: self.seat,
              kind: FRAME,
              step: 'ask',
              data: { seat: self.seat, card: cardOf(self) },
              label: 'Brazen Demagogue',
            },
          ]
        : [],
  },
};
