import type { Decision } from './decisions.ts';
import type {
  CardId,
  ClearingId,
  FactionId,
  HeldItem,
  ItemPiece,
  Json,
  Location,
  Phase,
  Seat,
  Suit,
  Victory,
} from './types.ts';

export interface ClearingView {
  id: ClearingId;
  suit: Suit;
  warriors: Record<Seat, number>;
  buildings: { seat: Seat; name: string }[];
  tokens: { seat: Seat; name: string }[];
  /** Building slots, including those that are taken. */
  slots: number;
  ruin: boolean;
  ruler: Seat | null;
}

export interface SeatView {
  seat: Seat;
  faction: FactionId;
  score: number;
  victory: Victory;
  /** Faction pieces not on the map, by name. */
  supply: Record<string, number>;
  /** Warriors kept on the faction board, such as officers. */
  boxed: number;
  handCount: number;
  clearingsRuled: number;
  /** Crafting pieces that can still be activated, by suit (Law 4.1.1). */
  crafting: Partial<Record<Suit, number>>;
  items: HeldItem[];
  play: CardId[];
  /** `cards` is null if you may only know how many there are. */
  piles: Record<string, { count: number; cards: CardId[] | null }>;
  /** What the faction's module shows to everyone. */
  summary: Json;
}

export interface BattleView {
  attacker: Seat;
  defender: Seat;
  /** The attacker treats this seat's warriors as its own. */
  ally: Seat | null;
  at: ClearingId;
  stage: string;
  dice: [number, number] | null;
  /** Hits each side will deal, once the dice are rolled. */
  hits: { attacker: number; defender: number } | null;
}

/** Everything one viewer may know. `you` is null for a spectator. */
export interface PlayerView {
  you: Seat | null;
  mapId: string;
  turn: { seat: Seat; number: number; phase: Phase };
  targetScore: number;
  seats: SeatView[];
  clearings: ClearingView[];
  pawns: Record<Seat, Location>;
  itemSupply: ItemPiece[];
  hand: CardId[];
  /** What your faction's module shows to you alone. */
  own: Json;
  deckCount: number;
  discard: CardId[];
  /** Dominance cards anyone may take (Law 3.3.3). */
  available: CardId[];
  battle: BattleView | null;
  waitingOn: { seat: Seat; kind: string; lawRef: string }[];
  decisions: Decision[];
  winners: Seat[];
}
