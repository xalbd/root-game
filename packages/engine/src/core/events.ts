import type {
  CardId,
  ClearingId,
  DraftCard,
  FactionId,
  ForestId,
  Item,
  ItemPiece,
  ItemZone,
  Json,
  LandmarkId,
  Location,
  Phase,
  PieceGroup,
  Seat,
  Victory,
  Zone,
} from './types.ts';

/** Why pieces left the map. `cost` is paying with your own. */
export type RemovalCause = 'battle' | 'effect' | 'cost';
export type RemovedGroup = PieceGroup & {
  at: ClearingId;
  /** Whoever removed it, who scores for it (Law 3.2.1). */
  by: Seat;
  /** Another piece takes its place at once (Law 21.23). */
  replaced?: true;
  /** It doesn't turn a relationship hostile (Law 26.11.2). */
  forgiven?: true;
};
/** `name` is there for a token (Law 15.2.4), and for a warrior with a name of its own (14.2.2). */
export type MovedGroup = { seat: Seat; kind: 'warrior' | 'pawn' | 'token'; count: number; name?: string };

/** Hits that an effect or ability added to a side's own, or took off them if `count` is negative. */
export type NamedHits = { name: string; count: number };
/** Hits one side deals. */
export interface Hits {
  /** Where extra and ignored hits come from, as far as something with a name did it. */
  from?: NamedHits[];
  rolled: number;
  /** Rolled hits after the limit (Law 4.3.3.1). */
  capped: number;
  /** What keeps this side from dealing any rolled hits (Law 14.2.5, 17.6.1.1). */
  stoppedBy?: string;
  extra: number;
}

/** An event of a faction module. Declare these as `type`, not `interface`, so that they count as JSON. */
export type FactionEvent = { type: string; [key: string]: Json };

/** What happened. Outcomes are included, so applying an event never needs rules or randomness. */
export type GameEvent =
  | { type: 'turnStarted'; seat: Seat; number: number }
  | { type: 'phaseStarted'; seat: Seat; phase: Phase }
  | { type: 'cardMoved'; card: CardId; from: Zone; to: Zone }
  /** All of the new deck. The discard pile is part of it, unless it `keepsDiscard`. */
  | { type: 'deckShuffled'; order: CardId[]; keepsDiscard?: true }
  /** Frog cards join the game (Law 16.3.4). They are shuffled into the deck next. */
  | { type: 'pondOpened'; cards: CardId[] }
  /** Cards from outside the deck, such as quests, top last. */
  | { type: 'pileFilled'; seat: Seat; pile: string; cards: CardId[] }
  | { type: 'pileShuffled'; seat: Seat; pile: string; order: CardId[] }
  | { type: 'handShown'; seat: Seat; to: Seat; cards: CardId[] }
  | { type: 'startingClearing'; seat: Seat; at: ClearingId; isHomeland?: true }
  /** Law 19.8.2. */
  | { type: 'draftDealt'; cards: DraftCard[] }
  /** Law 19.8.3. */
  | { type: 'factionDrafted'; seat: Seat; faction: FactionId; beside?: string[] }
  | ({ type: 'piecesPlaced'; at: ClearingId } & PieceGroup)
  /** Tokens put into forests, one for each (Law 15.3.1). */
  | { type: 'forestsFilled'; seat: Seat; tokens: { name: string; forest: ForestId }[] }
  /** Warriors placed in a forest, or removed from it if `count` is negative (Law 18.2.4). */
  | { type: 'warriorsCamped'; seat: Seat; name: string; forest: ForestId; count: number }
  /** A token shows its other side, which has a name of its own. The two sides trade places with the supply. */
  /** `by` is there if it wasn't the owner who turned it. */
  | { type: 'tokenTurned'; seat: Seat; at: Location; from: string; to: string; by?: Seat }
  /** `actor` takes the move. The pieces' owner may differ, if the actor forces them along (Law 1.5.5). */
  | { type: 'piecesMoved'; actor: Seat; from: Location; to: Location; pieces: MovedGroup[]; ferry?: true }
  /** Along with whoever took it, once a turn (Law 25.3.5). */
  | { type: 'ferryMoved'; to: ClearingId; key: string }
  /** Law 25.4.3. */
  | { type: 'pathOpened'; seat: Seat; path: string; key: string }
  /** In the order in which they are placed. The pieces that the map itself has are taken off it (Law 19.5). */
  | { type: 'landmarksDealt'; dealt: LandmarkId[] }
  /** Law 19.5.3. */
  | { type: 'landmarkPlaced'; seat: Seat; landmark: LandmarkId; at: ClearingId }
  /** Cards from the deck, face down next to the Black Market. Nobody has seen them. */
  | { type: 'marketStocked'; cards: CardId[] }
  | { type: 'marketSwapped'; seat: Seat; slot: number; gives: CardId; takes: CardId }
  /** The warriors of one removal are back on the map, so nothing else can bring them there. */
  | { type: 'warriorsReturned'; seat: Seat; removal: number }
  /** Everything removed at the same moment (Law 1.5.4). */
  | { type: 'piecesRemoved'; cause: RemovalCause; pieces: RemovedGroup[]; fromTreetop?: Seat }
  | { type: 'pawnPlaced'; seat: Seat; at: Location }
  /** From the supply onto the faction board, or back if `count` is negative. */
  | { type: 'warriorsBoxed'; seat: Seat; count: number }
  /** Between a box on the board of `seat` and another, or the supply of their `owner` where it is null (Law 11.2.4). */
  | { type: 'warriorsKept'; seat: Seat; owner: Seat; count: number; from: string | null; to: string | null }
  | { type: 'itemMoved'; item: ItemPiece; from: ItemZone; to: ItemZone }
  /** Flips or damages items, or undoes that. */
  | { type: 'itemsChanged'; seat: Seat; ids: string[]; exhausted?: boolean; damaged?: boolean }
  | { type: 'ruinsFilled'; items: Record<ClearingId, ItemPiece[]> }
  /** `seat` looks under a ruin without having to take what is there (Law 9.7.3). */
  | { type: 'ruinSeen'; seat: Seat; at: ClearingId; items: Item[] }
  /** `seat` searched a ruin, but can take nothing that is left (Law 9.7.3). */
  | { type: 'ruinKept'; seat: Seat; at: ClearingId }
  | { type: 'ruinRemoved'; at: ClearingId }
  /** The item, a torch, leaves the game (Law 26.6.2). */
  | { type: 'clearingScorched'; seat: Seat; at: ClearingId; item: string }
  | { type: 'craftersActivated'; seat: Seat; ids: string[]; at?: ClearingId[] }
  | { type: 'cardCrafted'; seat: Seat; card: CardId }
  /** Counts as used until the end of the turn. `card` is set if a crafted card did it. */
  | { type: 'abilityUsed'; seat: Seat; key: string; card: CardId | null }
  /** The action or rule that what follows comes from, where the events themselves don't show it. */
  | { type: 'named'; seat: Seat; name: string }
  | { type: 'battleStarted'; attacker: Seat; defender: Seat; at: ClearingId }
  /** The attacker treats this seat's warriors as its own. */
  | { type: 'battleJoined'; seat: Seat; attacker: Seat; at: ClearingId; defends?: Seat }
  /** `hits` if it isn't an ambush card, and deals another number (Mice-in-a-Bush). */
  | { type: 'ambushPlayed'; seat: Seat; card: CardId; foil: boolean; hits?: number }
  | { type: 'ambushDeclined'; seat: Seat; foil: boolean }
  | {
      type: 'diceRolled';
      attacker: Seat;
      defender: Seat;
      dice: [number, number];
      hits: { attacker: Hits; defender: Hits };
      /** One of the attacker's extra hits is because the defender could not fight back (Law 4.3.5.2). */
      defenseless?: boolean;
      /** What gave the defender the higher roll (Law 8.2.2). */
      swappedBy?: string;
    }
  /** Totals dealt, if effects changed them after the roll. */
  | {
      type: 'hitsCounted';
      attacker: Seat;
      defender: Seat;
      hits: { attacker: number; defender: number };
      from?: { attacker: NamedHits[]; defender: NamedHits[] };
    }
  | { type: 'battleEnded'; attacker: Seat; defender: Seat; at: ClearingId }
  /** Points can be negative. */
  | { type: 'scored'; seat: Seat; points: number; reason: string }
  /** Until the end of the seat's next action (Silver-Tongue). */
  | { type: 'ruleTreated'; seat: Seat; at: ClearingId; menu: number; step: string }
  | { type: 'victoryChanged'; seat: Seat; victory: Victory }
  | { type: 'gameWon'; winners: Seat[] }
  /** A score marker has entered a space with a hireling marker (Law 22.1.1). */
  | { type: 'hirelingEarned'; seat: Seat; space: number }
  /** `seat` takes control, from the supply or from another player. The pips are those of the control die (22.1.2). */
  | {
      type: 'hirelingHired';
      hireling: Seat;
      seat: Seat;
      from: Seat | null;
      pips: { gold: number; red: number };
      count: number;
    }
  /** One control marker goes (Law 22.1.3). */
  | { type: 'hirelingTired'; hireling: Seat; seat: Seat }
  | { type: 'faction'; seat: Seat; event: FactionEvent };

type Redacted =
  | 'marketStocked'
  | 'marketSwapped'
  | 'cardMoved'
  | 'deckShuffled'
  | 'pileFilled'
  | 'pileShuffled'
  | 'handShown'
  | 'ruinsFilled'
  | 'ruinSeen'
  | 'faction';
/** What one viewer is told. A hidden card appears as `null`. */
export type PublicEvent =
  | Exclude<GameEvent, { type: Redacted }>
  | { type: 'cardMoved'; card: CardId | null; from: Zone; to: Zone }
  | { type: 'deckShuffled'; keepsDiscard?: true }
  | { type: 'pileFilled'; seat: Seat; pile: string; count: number; cards: CardId[] | null }
  | { type: 'pileShuffled'; seat: Seat; pile: string }
  | { type: 'marketStocked'; count: number }
  | { type: 'marketSwapped'; seat: Seat; slot: number; gives: CardId | null; takes: CardId | null }
  | { type: 'handShown'; seat: Seat; to: Seat; count: number; cards: CardId[] | null }
  | { type: 'ruinsFilled' }
  | { type: 'ruinSeen'; seat: Seat; at: ClearingId; items: Item[] | null }
  /** `event` is what the faction's module lets this viewer see. */
  | { type: 'faction'; seat: Seat; faction: FactionId; event: FactionEvent };
