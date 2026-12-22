/** Index into `GameState.seats`, in turn order. */
export type Seat = number;
export type CardId = string;
export type ClearingId = string;
export type FactionId = string;
export type Suit = 'fox' | 'rabbit' | 'mouse';
export type CardSuit = Suit | 'bird';
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export type Zone = { zone: 'deck' } | { zone: 'discard' } | { zone: 'hand'; seat: Seat };

export interface SeatState {
  faction: FactionId;
  score: number;
  /** Warriors not on the map. */
  supply: number;
}

/** 128-bit generator state. Never leaves the server. */
export type RngState = [number, number, number, number];

export interface GameState {
  schema: number;
  rulesVersion: string;
  setup: { map: string; deck: string; factions: FactionId[] };
  seats: SeatState[];
  /** Warriors by clearing, then by seat. Zero counts are removed. */
  warriors: Record<ClearingId, Record<Seat, number>>;
  /** Top of the deck is the last element. */
  deck: CardId[];
  discard: CardId[];
  hands: CardId[][];
  rng: RngState;
  turn: { seat: Seat; number: number };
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

/** The one input an option may need. Anything more complex is a follow-up decision. */
export type Param =
  | { type: 'count'; min: number; max: number }
  | { type: 'subset'; size: number; of: string[] }
  | { type: 'allocate'; total: number; max: Record<string, number> };

/**
 * One legal choice. `subject`, `from` and `to` say what it does on the table, so a client can offer it as a
 * button, as a click on the board, or as dragging the subject from one place to another.
 */
export interface Option {
  id: string;
  action: string;
  label: string;
  subject?: { type: 'warrior'; seat: Seat } | { type: 'card'; card: CardId };
  from?: Place;
  to?: Place;
  target?: Seat;
  param?: Param;
}
export type Place =
  { at: 'clearing'; clearing: ClearingId } | { at: 'hand'; seat: Seat } | { at: 'deck' } | { at: 'discard' };

/** An action the player might expect but can't take now, and why. */
export interface Unavailable {
  action: string;
  reason: string;
  lawRef: string;
}

export interface Decision {
  id: string;
  seat: Seat;
  /** Public: other players see this and nothing else about the decision. */
  kind: string;
  lawRef: string;
  prompt: string;
  options: Option[];
  unavailable: Unavailable[];
}

/** With the frame that asked, which gets the answer even if other frames are above it by then. Internal. */
export interface PendingDecision extends Decision {
  frame: number;
}

export interface Intent {
  /** Never reused, not even after an undo, so a double click or an old tab can't answer a later question. */
  decisionId: string;
  optionId: string;
  param?: Json;
}

/** What happened. Outcomes are included, so applying an event never needs rules or randomness. */
export type GameEvent =
  | { type: 'turnStarted'; seat: Seat; number: number }
  | { type: 'cardMoved'; card: CardId; from: Zone; to: Zone }
  | { type: 'deckShuffled'; order: CardId[] }
  | { type: 'warriorsPlaced'; seat: Seat; at: ClearingId; count: number }
  | {
      type: 'warriorsMoved';
      seat: Seat;
      actor: Seat;
      from: ClearingId;
      to: ClearingId;
      count: number;
    }
  | { type: 'warriorsRemoved'; seat: Seat; actor: Seat; at: ClearingId; count: number }
  | { type: 'battleStarted'; attacker: Seat; defender: Seat; at: ClearingId }
  | { type: 'ambushPlayed'; seat: Seat; card: CardId; foil: boolean }
  | { type: 'ambushDeclined'; seat: Seat; foil: boolean }
  | {
      type: 'diceRolled';
      attacker: Seat;
      defender: Seat;
      dice: [number, number];
      /** Rolled hits after capping by warriors (Law 4.3.3.1), plus extras. */
      hits: { attacker: Hits; defender: Hits };
    }
  | { type: 'battleEnded'; attacker: Seat; defender: Seat; at: ClearingId }
  | { type: 'scored'; seat: Seat; points: number; reason: string }
  | { type: 'gameWon'; winners: Seat[] };

export interface Hits {
  rolled: number;
  capped: number;
  extra: number;
}

/** A hidden card appears as `null`. */
export type PublicEvent =
  | Exclude<GameEvent, { type: 'cardMoved' | 'deckShuffled' }>
  | { type: 'cardMoved'; card: CardId | null; from: Zone; to: Zone }
  | { type: 'deckShuffled' };

export type Item = 'boot' | 'bag' | 'crossbow' | 'hammer' | 'sword' | 'tea' | 'coins' | 'torch';
/** One entry per crafting piece needed. */
export type CraftCost = (Suit | 'any')[];

export type CardInfo = { id: CardId; name: string; suit: CardSuit; text: string } & (
  | { kind: 'ambush' }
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
  /** Diagonally opposite corner clearings. */
  opposites: [ClearingId, ClearingId][];
}

export interface ClearingView {
  id: ClearingId;
  suit: Suit;
  warriors: Record<Seat, number>;
  ruler: Seat | null;
}

/** Everything one viewer may know. `you` is null for a spectator. */
export interface PlayerView {
  you: Seat | null;
  mapId: string;
  turn: { seat: Seat; number: number };
  targetScore: number;
  seats: {
    seat: Seat;
    faction: FactionId;
    score: number;
    supply: number;
    handCount: number;
    clearingsRuled: number;
  }[];
  clearings: ClearingView[];
  hand: CardId[];
  deckCount: number;
  discard: CardId[];
  waitingOn: { seat: Seat; kind: string; lawRef: string }[];
  decisions: Decision[];
  winners: Seat[];
}
