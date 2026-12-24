import type { ClearingId, Ctx, GameState, Seat } from '../../src/index.ts';
import { craftCard, craftOptions } from '../../src/kit.ts';
import { startOfGame } from '../../src/rules/turn.ts';
import { autumnWorld, pull, Scene } from '../scene.ts';
import type { StubFaction } from '../stubs/index.ts';

/** Scenes with the real cards, on the Autumn map. */

type Arrange = (s: GameState) => void;
export const scene = (
  factions: StubFaction[],
  arrange: Arrange,
  run?: (c: Ctx) => void,
  world = autumnWorld,
) => new Scene(factions, arrange, run, world);
/** Whole turns, from the start of the first one. */
export const playing = (factions: StubFaction[], arrange: Arrange, world = autumnWorld) =>
  scene(
    factions,
    (s) => {
      arrange(s);
      s.stack = [{ id: 0, kind: 'turn', step: 'begin', data: startOfGame }];
    },
    undefined,
    world,
  );

export const craft =
  (card: string, seat = 0) =>
  (c: Ctx) => {
    const o = craftOptions(c, seat).options.find((x) => x.id.startsWith(`craft:${card}:`));
    if (!o) throw new Error(`${card} can't be crafted`);
    craftCard(c, seat, o);
  };

function change(s: GameState, seat: Seat, to: Partial<GameState['seats'][number]>) {
  const st = s.seats[seat];
  if (st) Object.assign(st, to);
}
export const setScore = (s: GameState, seat: Seat, points: number) => change(s, seat, { score: points });
export const dominant = (s: GameState, seat: Seat, suit: 'fox' | 'bird' = 'fox') =>
  change(s, seat, { victory: { type: 'dominance', card: `dominance-${suit}-1`, suit } });
export const allied = (s: GameState, seat: Seat, partner: Seat) =>
  change(s, seat, { victory: { type: 'coalition', card: 'dominance-fox-1', with: partner } });

/** What is left to draw, top card first. The rest of the deck is out of the game. */
export const pulled = (s: GameState, ...cards: string[]) => pull(s, cards);
export function stackDeck(s: GameState, ...cards: string[]) {
  pull(s, cards);
  s.deck = cards.toReversed();
}
export const items = (s: Scene, seat: Seat) => s.state.seats[seat]?.items ?? [];
export const scores = (s: Scene) => s.state.seats.map((p) => p.score);
/** `2 1.warrior c6`: how many, whose, what and where, for each batch. */
export const removed = (s: Scene) =>
  s.find('piecesRemoved').map((e) => e.pieces.map((p) => `${p.count} ${p.seat}.${p.name} ${p.at}`));
/** The effects a player is offered now, without the rest of the menu. */
export const effectsOffered = (s: Scene) => s.options().filter((o) => o.startsWith('use:'));
export const at = (clearing: ClearingId) => ({ at: 'clearing', clearing }) as const;
