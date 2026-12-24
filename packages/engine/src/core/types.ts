import type { PendingDecision } from './decisions.ts';

/** Index into `GameState.seats`, in turn order. */
export type Seat = number;
export type CardId = string;
export type ClearingId = string;
export type ForestId = string;
export type FactionId = string;
export type Suit = 'fox' | 'rabbit' | 'mouse';
/** A clearing can also be a frog one, whatever is printed on it (Law 16.2.1.1). */
export type ClearingSuit = Suit | 'frog';
export type CardSuit = ClearingSuit | 'bird';
export type Phase = 'birdsong' | 'daylight' | 'evening';
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export type PieceKind = 'warrior' | 'building' | 'token' | 'pawn';
/** Identical pieces of one faction. `name` is `warrior`, or the faction's own word for a building or token. */
export type PieceGroup = {
  seat: Seat;
  kind: Exclude<PieceKind, 'pawn'>;
  name: string;
  count: number;
};
/** Where a pawn is, or where pieces move from or to. */
export type Location = { at: 'clearing'; clearing: ClearingId } | { at: 'forest'; forest: ForestId };

/** Where a card is. A pile belongs to a faction, which says who may see it. */
export type Zone =
  | { zone: 'deck' }
  | { zone: 'discard' }
  /** The discard pile for frog cards (Law 16.2.3). Only `bottom` when a card goes there. */
  | { zone: 'pond'; bottom?: true }
  /** Dominance cards beside the map (Law 3.3.3). */
  | { zone: 'available' }
  | { zone: 'hand'; seat: Seat }
  /** The play area: lasting effects and an activated dominance card (Law 2.1.4). */
  | { zone: 'play'; seat: Seat }
  | { zone: 'pile'; seat: Seat; pile: string };

export type ItemPiece = { id: string; item: Item };
/** An item on a faction board. Only some factions ever turn or damage theirs. */
export type HeldItem = ItemPiece & { exhausted: boolean; damaged: boolean };
export type ItemZone =
  | { zone: 'supply' }
  | { zone: 'seat'; seat: Seat }
  | { zone: 'ruin'; clearing: ClearingId }
  /** Out of the game. */
  | { zone: 'box' };

/** How a seat can win. Without `points` its score marker is off the track, and it can't score (Law 3.3.1). */
export type Victory =
  | { type: 'points' }
  | { type: 'dominance'; card: CardId; suit: CardSuit }
  | { type: 'coalition'; card: CardId; with: Seat };

export interface SeatState {
  faction: FactionId;
  score: number;
  victory: Victory;
  /** The starting clearing, which limits where later factions may start. */
  home: ClearingId | null;
  /** Faction pieces that are neither on the map nor boxed, by name. Tracks follow from this. */
  supply: Record<string, number>;
  /** Where warriors with names of their own are (Law 14.2.2, 18.2.4). The `warriors` there include them. */
  champions?: Record<string, Location>;
  /** The same for a single one, in games from before there could be several. */
  champion?: ClearingId | null;
  /** Warriors kept on the faction board, such as officers. */
  boxed: number;
  /**
   * Warriors of any seat on this faction board, by box and then by whose they are (Law 11.2.4). Only for factions
   * that name such boxes.
   */
  boxes?: Record<string, Record<Seat, number>>;
  /** Crafted Items box, or everything a Vagabond carries. */
  items: HeldItem[];
  /** Play area. */
  play: CardId[];
  /** The faction's own piles of cards, by name. */
  piles: Record<string, CardId[]>;
  /** The faction's own state. Only its module knows what is inside. */
  own: Json;
}

export interface ClearingState {
  /** Zero counts are removed. */
  warriors: Record<Seat, number>;
  buildings: { seat: Seat; name: string }[];
  tokens: { seat: Seat; name: string }[];
  /** Null without a ruin. The items under it are secret. */
  ruin: { items: ItemPiece[] } | null;
}

/** 128-bit generator state. Never leaves the server. */
export type RngState = [number, number, number, number];

export interface TurnState {
  seat: Seat;
  number: number;
  phase: Phase;
  /** Crafting pieces activated this turn (Law 4.1.1). */
  activated: string[];
  /** Once-per-turn effects and actions already used. */
  used: string[];
}

export interface GameState {
  schema: number;
  rulesVersion: string;
  setup: { map: string; deck: string; factions: FactionId[]; targetScore: number };
  seats: SeatState[];
  board: Record<ClearingId, ClearingState>;
  /** Tokens in forests (Law 15.2.1). Only if a faction ever put one there. */
  forests?: Record<ForestId, { seat: Seat; name: string }[]>;
  /** Warriors in forests (Law 18.2.4). Only once there were any. Zero counts are removed. */
  camps?: Record<ForestId, Record<Seat, number>>;
  /** Clearings with the Scoundrel's torch, where nothing can be placed or moved any more (Law 26.6.2). */
  scorched?: ClearingId[];
  pawns: Record<Seat, Location>;
  /** Items that can be crafted. */
  items: ItemPiece[];
  /** Top of the deck is the last element. */
  deck: CardId[];
  discard: CardId[];
  /** Discarded frog cards, top last (Law 16.2.3). Only if somebody brought frog cards. */
  pond?: CardId[];
  available: CardId[];
  hands: CardId[][];
  rng: RngState;
  turn: TurnState;
  /** Rules in progress, innermost last. Plain JSON, so a game can be saved at any point. */
  stack: Frame[];
  nextFrameId: number;
  /** Who must act right now. Often not the player whose turn it is. */
  pending: PendingDecision[];
  /** Empty until the game ends. A list, because coalitions win together. */
  winners: Seat[];
}

export interface Frame {
  /** Never reused within a game. */
  id: number;
  kind: string;
  step: string;
  data: Json;
}

export type Item = 'boot' | 'bag' | 'crossbow' | 'hammer' | 'sword' | 'tea' | 'coins' | 'torch';
/** One entry per crafting piece needed. */
export type CraftCost = (ClearingSuit | 'any')[];

export type CardInfo = {
  id: CardId;
  name: string;
  suit: CardSuit;
  text: string;
} /** One that `sinks` goes to the bottom of the Pond once played. */ & (
  | { kind: 'ambush'; sinks?: true }
  | { kind: 'dominance' }
  | { kind: 'item'; cost: CraftCost; item: Item; points: number }
  /** `effect` is the same for identical copies. Lasting effects stay in the play area (Law 4.1.3). */
  | { kind: 'effect'; cost: CraftCost; effect: string; lasting: boolean }
);

export interface QuestInfo {
  id: string;
  name: string;
  suit: Suit;
  /** What the Vagabond must exhaust. Both may be the same. */
  items: [Item, Item];
}

export interface MapInfo {
  id: string;
  name: string;
  clearings: {
    id: ClearingId;
    suit: Suit;
    x: number;
    y: number;
    /** Building slots, including one that starts under a ruin. */
    slots: number;
    ruin: boolean;
  }[];
  paths: [ClearingId, ClearingId][];
  rivers: [ClearingId, ClearingId][];
  /** Two forests are adjacent when they share both ends of one path (Law 2.4.1). */
  forests: { id: string; x: number; y: number; clearings: ClearingId[] }[];
  /** Clearings that are not on the map edge (Law 15.3.3). */
  inner: ClearingId[];
  /** Diagonally opposite corner clearings. */
  opposites: [ClearingId, ClearingId][];
}
