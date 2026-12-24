import { frogCards } from '../../content/frogCards.ts';
import type { FrameHandler } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { canPlace, riverside } from '../../rules/queries.ts';
import { PEACEFUL } from './board.ts';

const FIRST = 5;

/** Law 16.3. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    c.ask({
      seat,
      kind: 'diaspora.home',
      lawRef: '16.3.2',
      prompt: `Choose a clearing on the river for your first ${FIRST} warriors and a Peaceful enclave.`,
      options: riverside(c)
        .filter((at) => canPlace(c, seat, 'warrior', at))
        .map((at) => ({
          id: `start:${at}`,
          action: 'start',
          label: 'Start here',
          subject: { type: 'warrior', seat },
          from: { at: 'supply', seat },
          to: inClearing(at),
        })),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no clearing`);
    const at = o.to.clearing;
    c.emit({ type: 'startingClearing', seat, at });
    placePieces(c, seat, 'warrior', at, FIRST);
    placePieces(c, seat, PEACEFUL, at);
    // 16.3.3 and 16.3.4. The first hands were dealt before (5.1.3).
    const cards = frogCards.filter(({ kind }) => c.s.seats.length > 2 || kind !== 'dominance');
    c.emit({ type: 'pondOpened', cards: cards.map((card) => card.id) });
    c.emit({ type: 'deckShuffled', order: c.shuffle([...c.s.deck, ...(c.s.pond ?? [])]) });
    c.pop();
  },
};
