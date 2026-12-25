import type { BotChoice } from '../../src/core/automaton.ts';
import { ORDER } from '../../src/factions/clockwork/order.ts';
import { SCRIPT } from '../../src/factions/clockwork/script.ts';
import type { CardId, ClearingId, FactionId, GameState, Phase, Seat } from '../../src/index.ts';
import { autumnWorld, put, Scene } from '../scene.ts';

/** Pieces by seat, name and clearing, such as `{ warrior: { c1: 3 } }`. */
export type Pieces = { [name: string]: Partial<Record<ClearingId, number>> | undefined };
export interface Situation {
  /** The bot is in seat 0. */
  bot: FactionId;
  others?: FactionId[];
  pieces?: Pieces[];
  /** The order card, already revealed. */
  order?: CardId;
  /** The top of the deck, the first one on top. */
  deck?: CardId[];
  choice?: Partial<BotChoice>;
  also?(s: GameState): void;
}

/** One phase of a bot's turn on the Autumn map, up to its first act. */
export function phase(
  name: Phase,
  { bot, others = ['eyrie'], pieces = [], order, deck = [], choice, also }: Situation,
) {
  return new Scene(
    [bot, ...others],
    (s) => {
      s.turn.phase = name;
      if (choice) s.setup.clockwork = { [bot]: { level: 'default', traits: [], ...choice } };
      for (const [seat, own] of pieces.entries())
        for (const [piece, places] of Object.entries(own))
          for (const [at, count] of Object.entries(places ?? {})) put(s, seat, piece, at, count);
      const wanted = [...deck.toReversed(), ...(order ? [order] : [])];
      s.deck = [...s.deck.filter((x) => !wanted.includes(x)), ...deck.toReversed()];
      const pile = s.seats[0]?.piles[ORDER];
      if (order) pile?.push(order);
      also?.(s);
    },
    (c) => c.push(SCRIPT, 'start'),
    autumnWorld,
  );
}

export function setScore(s: GameState, seat: Seat, score: number) {
  const there = s.seats[seat];
  if (there) there.score = score;
}

/** Lets the bot act until somebody else is asked, or the phase is over. Returns the ids of its acts. */
export function acts(s: Scene, most = 40): string[] {
  const done: string[] = [];
  while (s.asked[0] === '0 clockwork.act' && done.length < most) {
    const [id] = s.options();
    done.push(id as string);
    s.answer(id as string);
  }
  return done;
}
