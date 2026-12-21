import { getMap } from './content/index.ts';
import type { GameEvent, GameState, PlayerView, PublicEvent, Seat, Zone } from './core/types.ts';
import { rules } from './game.ts';
import { rulerOf, suitsOf } from './rules/queries.ts';

/**
 * What one viewer may know. This is an allow-list: name each public field here, and never copy state across
 * wholesale, so that forgetting something hides it instead of leaking it.
 */
export function viewFor(s: GameState, viewer: Seat | null): PlayerView {
  const clearings = getMap(s.setup.map).clearings.map(({ id }) => ({
    id,
    suit: suitsOf(s, id)[0] as PlayerView['clearings'][number]['suit'],
    warriors: { ...s.warriors[id] },
    ruler: rulerOf(s, id),
  }));
  return {
    you: viewer,
    mapId: s.setup.map,
    turn: { seat: s.turn.seat, number: s.turn.number },
    targetScore: rules.targetScore,
    seats: s.seats.map((p, seat) => ({
      seat,
      faction: p.faction,
      score: p.score,
      supply: p.supply,
      handCount: s.hands[seat]?.length ?? 0,
      clearingsRuled: clearings.filter((c) => c.ruler === seat).length,
    })),
    clearings,
    hand: viewer === null ? [] : [...(s.hands[viewer] ?? [])],
    deckCount: s.deck.length,
    discard: [...s.discard],
    waitingOn: s.pending.map(({ seat, kind, lawRef }) => ({ seat, kind, lawRef })),
    decisions: s.pending
      .filter((p) => p.seat === viewer)
      .map(({ id, seat, kind, lawRef, prompt, options, unavailable }) => ({
        id,
        seat,
        kind,
        lawRef,
        prompt,
        options,
        unavailable,
      })),
    winners: [...s.winners],
  };
}

/**
 * Every event type is listed, so a new one won't compile until someone decides who may see it. The default
 * throws rather than passing an unknown event through.
 */
export function redactEvent(e: GameEvent, viewer: Seat | null): PublicEvent {
  switch (e.type) {
    case 'cardMoved': {
      const visible = (z: Zone) => z.zone === 'discard' || (z.zone === 'hand' && z.seat === viewer);
      return { ...e, card: visible(e.from) || visible(e.to) ? e.card : null };
    }
    case 'deckShuffled':
      return { type: 'deckShuffled' };
    case 'turnStarted':
    case 'warriorsPlaced':
    case 'warriorsMoved':
    case 'warriorsRemoved':
    case 'battleStarted':
    case 'ambushPlayed':
    case 'ambushDeclined':
    case 'diceRolled':
    case 'battleEnded':
    case 'scored':
    case 'gameWon':
      return e;
    default:
      e satisfies never;
      throw new Error('this event has no visibility rule');
  }
}
