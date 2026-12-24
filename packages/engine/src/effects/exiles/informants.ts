import type { EffectModule, Game } from '../../core/module.ts';
import type { CardId, Seat } from '../../core/types.ts';
import { cardOptions, drawAnyway, getCard, subjectCard } from '../../kit.ts';

const FRAME = 'informants';
type Draw = { seat: Seat; count: number };
const suitOf = (card: CardId) => {
  const { suit } = getCard(card);
  return `${suit.charAt(0).toUpperCase()}${suit.slice(1)}`;
};
const ambushes = (g: Game): CardId[] => {
  const found = g.s.discard.filter((card) => getCard(card).kind === 'ambush');
  // Copies are the same.
  return [...new Map(found.map((card) => [getCard(card).suit, card])).values()];
};

export const informants: EffectModule = {
  id: FRAME,
  frames: {
    [FRAME]: {
      enter(c, f) {
        const { seat, count } = f.data as Draw;
        c.ask({
          seat,
          kind: FRAME,
          lawRef: '4.1.3',
          prompt: `Informants: draw ${count === 1 ? 'a card' : `${count} cards`}, or take an ambush card from the discard pile instead?`,
          options: [
            {
              id: 'draw',
              action: 'draw',
              label: count === 1 ? 'Draw a card' : `Draw ${count} cards`,
              from: { at: 'deck' },
              to: { at: 'hand', seat },
            },
            // Which suit is all there is to choose.
            ...cardOptions(ambushes(c), 'take', 'Take', { zone: 'discard' }, { zone: 'hand', seat }).map(
              (o) => ({ ...o, label: `${o.label} (${suitOf(subjectCard(o))})` }),
            ),
          ],
          unavailable: [],
        });
      },
      answer(c, f, _d, o) {
        const { seat, count } = f.data as Draw;
        c.pop();
        if (o.action === 'draw') return drawAnyway(c, seat, count);
        c.emit({ type: 'named', seat, name: 'Informants' });
        c.emit({
          type: 'cardMoved',
          card: subjectCard(o),
          from: { zone: 'discard' },
          to: { zone: 'hand', seat },
        });
      },
    },
  },
  hooks: {
    insteadOfDrawing: (g, { seat }, count) =>
      g.s.turn.phase === 'evening' && g.s.turn.seat === seat && ambushes(g).length > 0
        ? { kind: FRAME, step: 'ask', data: { seat, count } satisfies Draw }
        : null,
  },
};
