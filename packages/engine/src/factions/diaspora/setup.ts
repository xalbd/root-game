import { frogCards } from '../../content/frogCards.ts';
import type { FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { adjacentTo, canPlace, riverside } from '../../rules/queries.ts';
import { settle } from '../corners.ts';
import { homelandsFor, isAdvanced } from '../homelands.ts';
import { PEACEFUL } from './board.ts';

const FIRST = 5;

/** The setup card: a river clearing that is nobody's homeland, or if there is none, one next to the river. */
function starts(g: Game, seat: Seat): ClearingId[] {
  const river = riverside(g);
  if (!isAdvanced(g)) return river.filter((at) => canPlace(g, seat, 'warrior', at));
  const open = homelandsFor(g, seat, { pieces: ['warrior', PEACEFUL] });
  const onRiver = open.filter((at) => river.includes(at));
  const beside = open.filter((at) => adjacentTo(g, at).some((x) => river.includes(x)));
  return [onRiver, beside, open].find((x) => x.length > 0) ?? [];
}

/** Law 16.3. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    c.ask({
      seat,
      kind: 'diaspora.home',
      lawRef: '16.3.2',
      prompt: `Choose a clearing on the river for your first ${FIRST} warriors and a Peaceful enclave.`,
      options: starts(c, seat).map((at) => ({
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
    settle(c, seat, at);
    placePieces(c, seat, 'warrior', at, FIRST);
    placePieces(c, seat, PEACEFUL, at);
    // 16.3.3 and 16.3.4. The first hands were dealt before (5.1.3).
    const cards = frogCards.filter(({ kind }) => c.s.seats.length > 2 || kind !== 'dominance');
    c.emit({ type: 'pondOpened', cards: cards.map((card) => card.id) });
    c.emit({ type: 'deckShuffled', order: c.shuffle([...c.s.deck, ...(c.s.pond ?? [])]) });
    c.pop();
  },
};
