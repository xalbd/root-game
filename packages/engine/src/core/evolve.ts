import type { CardId, ClearingId, GameEvent, GameState, Seat, Zone } from './types.ts';

function pile(s: GameState, z: Zone): CardId[] {
  if (z.zone === 'deck') return s.deck;
  if (z.zone === 'discard') return s.discard;
  const hand = s.hands[z.seat];
  if (!hand) throw new Error(`no hand for seat ${z.seat}`);
  return hand;
}

function addWarriors(s: GameState, at: ClearingId, seat: Seat, delta: number) {
  s.warriors[at] ??= {};
  const here = s.warriors[at];
  const count = (here[seat] ?? 0) + delta;
  if (count < 0) throw new Error(`seat ${seat} has no such warriors in ${at}`);
  if (count === 0) delete here[seat];
  else here[seat] = count;
}

function seatState(s: GameState, seat: Seat) {
  const st = s.seats[seat];
  if (!st) throw new Error(`no seat ${seat}`);
  return st;
}

/** Apply one event, in place. The only code that changes material state. */
export function evolve(s: GameState, e: GameEvent): void {
  switch (e.type) {
    case 'turnStarted':
      s.turn = { seat: e.seat, number: e.number };
      return;
    case 'cardMoved': {
      const from = pile(s, e.from);
      const i = from.lastIndexOf(e.card);
      if (i < 0) throw new Error(`${e.card} is not in ${e.from.zone}`);
      from.splice(i, 1);
      pile(s, e.to).push(e.card);
      return;
    }
    case 'deckShuffled':
      s.deck = [...e.order];
      s.discard = [];
      return;
    case 'warriorsPlaced':
      seatState(s, e.seat).supply -= e.count;
      if (seatState(s, e.seat).supply < 0) throw new Error('supply is empty');
      addWarriors(s, e.at, e.seat, e.count);
      return;
    case 'warriorsMoved':
      addWarriors(s, e.from, e.seat, -e.count);
      addWarriors(s, e.to, e.seat, e.count);
      return;
    case 'warriorsRemoved':
      addWarriors(s, e.at, e.seat, -e.count);
      seatState(s, e.seat).supply += e.count;
      return;
    case 'scored':
      seatState(s, e.seat).score += e.points;
      return;
    case 'gameWon':
      s.winners = [...e.winners];
      return;
    case 'battleStarted':
    case 'battleEnded':
    case 'ambushPlayed':
    case 'ambushDeclined':
    case 'diceRolled':
      return;
    default:
      e satisfies never;
  }
}
