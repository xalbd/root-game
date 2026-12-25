import type { BotChoice } from './automaton.ts';
import type { PendingDecision } from './decisions.ts';

/** Index into `GameState.seats`, in turn order. */
export type Seat = number;
export type CardId = string;
export type ClearingId = string;
export type ForestId = string;
export type FactionId = string;
export type LandmarkId = string;
/** One side of a hireling card (Law 22). */
export type HirelingId = string;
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
  /** With `keepsScore` the score marker stays on the track, and thirty points win too (Brazen Demagogue). */
  | { type: 'dominance'; card: CardId; suit: CardSuit; keepsScore?: true }
  | { type: 'coalition'; card: CardId; with: Seat };

export interface SeatState {
  faction: FactionId;
  score: number;
  victory: Victory;
  /** The starting clearing, which limits where later factions may start. */
  home: ClearingId | null;
  /** All of them, in the advanced setup (Law 19.8.3.1). */
  homelands?: ClearingId[];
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

export interface HirelingState {
  id: HirelingId;
  controller: Seat | null;
  /** Control markers (Law 22.1.2). */
  left: number;
  /** The turn in which its controller got it. */
  since: number;
  /** Its pieces and items, kept like those of a player. */
  state: SeatState;
}

export interface ClearingState {
  /** Zero counts are removed. */
  warriors: Record<Seat, number>;
  buildings: { seat: Seat; name: string }[];
  tokens: { seat: Seat; name: string }[];
  /** Null without a ruin. The items under it are secret, except from those who have looked (Law 9.7.3). */
  ruin: { items: ItemPiece[]; seenBy?: Seat[] } | null;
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
  /** Whose pieces have moved into which clearing, as "0:c5". Only with hirelings, since only they ask. */
  arrived?: string[];
  /**
   * A clearing that counts as ruled by a seat until its next action is over (Silver-Tongue). `menu` and `step` are the
   * question that this action is chosen from, and `isAsked` is set once it has been asked again.
   */
  treated?: { seat: Seat; at: ClearingId; menu: number; step: string; isAsked?: true };
}

/** A faction setup card in the pool. */
export interface DraftCard {
  faction: FactionId;
  /** What was dealt out beside it, such as a character (Law 19.8.2.3, 19.8.2.4). The faction knows what it means. */
  beside?: string[];
  /** It can't be chosen before a militant faction is (Law 19.8.2.2). */
  isLocked?: true;
}

export interface GameState {
  schema: number;
  rulesVersion: string;
  setup: {
    map: string;
    deck: string;
    factions: FactionId[];
    targetScore: number;
    /** How many landmarks are dealt, and out of which (Law 19.5). */
    landmarks?: LandmarkChoice;
    /** The hireling cards to deal three from, by the id of their undemoted side (Law 19.6). */
    hirelings?: HirelingId[];
    /** The advanced setup (Law 19). `from` are the factions to draft from, or null if everybody has chosen before. */
    advanced?: { from: FactionId[] | null };
    /** The difficulty and the traits of the Clockwork bots (Rootbotics 3.3), where they aren't the usual ones. */
    clockwork?: Record<FactionId, BotChoice>;
    /** The expansions it is played with. Without this, everything can be used. */
    boxes?: string[];
  };
  seats: SeatState[];
  /** The setup cards that nobody has chosen yet (Law 19.8.2). Only until everyone has a faction. */
  draft?: DraftCard[];
  /** The three in play (Law 22). The first one's pieces belong to a seat after those of the players, and so on. */
  hirelings?: HirelingState[];
  /** The spaces that still have a hireling marker, and how many hirelings each player may still take (Law 22.1.1). */
  hiring?: { markers: number[]; earned: Record<Seat, number> };
  board: Record<ClearingId, ClearingState>;
  /** Tokens in forests (Law 15.2.1). Only if a faction ever put one there. */
  forests?: Record<ForestId, { seat: Seat; name: string }[]>;
  /** Warriors in forests (Law 18.2.4). Only once there were any. Zero counts are removed. */
  camps?: Record<ForestId, Record<Seat, number>>;
  /** Clearings with the Scoundrel's torch, where nothing can be placed or moved any more (Law 26.6.2). */
  scorched?: ClearingId[];
  /** Only on a map with markers of its own (Law 25), or with landmarks (Law 24). */
  terrain?: Terrain;
  pawns: Record<Seat, Location>;
  /** Items that can be crafted. */
  items: ItemPiece[];
  /** Top of the deck is the last element. */
  deck: CardId[];
  discard: CardId[];
  /** Discarded frog cards, top last (Law 16.2.3). Only if somebody brought frog cards. */
  pond?: CardId[];
  available: CardId[];
  /** Face down next to the Black Market, and who put them there, if that was a player. Only with that landmark. */
  market?: { card: CardId; by: Seat | null }[];
  /** The building in the slot that the Elder Treetop adds, if there is one. */
  treetop?: { seat: Seat; name: string } | null;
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

export type Item = 'boot' | 'bag' | 'crossbow' | 'hammer' | 'sword' | 'tea' | 'coins' | 'torch' | 'club';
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
    /** Printed, or dealt with the suit markers (Law 19.1). */
    suit: Suit;
    x: number;
    y: number;
    /** Building slots, including one that starts under a ruin. */
    slots: number;
    ruin: boolean;
    /** Suits that a landmark here adds, even if the printed one is covered. */
    adds?: Suit[];
  }[];
  paths: [ClearingId, ClearingId][];
  rivers: [ClearingId, ClearingId][];
  /** Two forests are adjacent when they share both ends of one path (Law 2.4.1). */
  forests: {
    id: string;
    x: number;
    y: number;
    clearings: ClearingId[];
    /** All around it: clearings and `bends`. Only if the paths between its clearings don't say it. */
    ring?: string[];
  }[];
  /** Clearings that are not on the map edge (Law 15.3.3). */
  inner: ClearingId[];
  /** Diagonally opposite corner clearings. */
  opposites: [ClearingId, ClearingId][];
  /** The suits above are only a suggestion, and get shuffled (Law 19.1). */
  dealsSuits?: true;
  /** Points that paths lead through, which are no clearings: under a bridge, or in a flooded clearing (Law 25.5.2). */
  bends?: Record<string, { x: number; y: number }>;
  /** The paths as they are drawn, from point to point, if that isn't from clearing to clearing. */
  lines?: [string, string][];
  /** Paths that divide forests, but lead nowhere now: closed (Law 25.4.2) or flooded (25.5.2.1). */
  closed?: [string, string][];
  /** Every clearing by the lake (Law 25.3.3). The rivers link each of them to each other. */
  coast?: ClearingId[];
  /** Where the Ferry (Law 25.3.1) and the Tower (25.4.1) are, if the map has them. */
  ferry?: ClearingId;
  tower?: ClearingId;
  /** Every landmark on the map, the Ferry and the Tower among them (Law 24). */
  landmarks?: PlacedLandmark[];
}
export interface PlacedLandmark {
  id: LandmarkId;
  at: ClearingId;
}
export interface LandmarkChoice {
  count: 1 | 2;
  from: LandmarkId[];
}

/** What markers change about a printed map. A new object after each change, so that `mapFor` can remember its answer. */
export interface Terrain {
  suits: Record<ClearingId, Suit>;
  /** Law 25.5.1.1. */
  flooded?: ClearingId[];
  /** Paths that are closed no longer (Law 25.4.3), as "c2-c5". */
  opened?: string[];
  /** Where these two are now. Null while a player still has to place them (Law 19.5), wherever the map puts them. */
  ferry?: ClearingId | null;
  tower?: ClearingId | null;
  /** The other landmarks. */
  landmarks?: PlacedLandmark[];
}
