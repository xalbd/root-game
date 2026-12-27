import type { Decision } from './decisions.ts';
import type { Hits, NamedHits } from './events.ts';
import type {
  CardId,
  ClearingId,
  ClearingSuit,
  DraftCard,
  FactionId,
  ForestId,
  HeldItem,
  HirelingId,
  Item,
  ItemPiece,
  Json,
  Location,
  Phase,
  Seat,
  Suit,
  Terrain,
  Victory,
} from './types.ts';

export interface PieceView {
  seat: Seat;
  name: string;
  /** Which side is up, or for its owner what the others can't see (Law 13.2.2.1). */
  face?: { name: string; isHidden: boolean };
  /** It crafted this turn, so it can't again (Law 4.1.1). */
  activated?: true;
}

export interface ClearingView {
  id: ClearingId;
  /** As printed. */
  suit: Suit;
  /** What it counts as, if that is anything else (Law 16.2.1.1). */
  suits?: ClearingSuit[];
  warriors: Record<Seat, number>;
  buildings: PieceView[];
  tokens: PieceView[];
  /** Building slots, including those that are taken. */
  slots: number;
  ruin: boolean;
  /** How many items are still under the ruin, if any: everyone sees one being taken. */
  ruinItems?: number;
  /** What the viewer has seen under the ruin. Nobody else is told. */
  underRuin?: Item[];
  ruler: Seat | null;
}

/** A clearing beside the map, which its faction always rules (Law 12.2.2). */
export interface OwnClearingView {
  id: ClearingId;
  seat: Seat;
  warriors: number;
  nextTo: ClearingId[];
}

export interface SeatView {
  seat: Seat;
  faction: FactionId;
  score: number;
  victory: Victory;
  /** Faction pieces not on the map, by name. */
  supply: Record<string, number>;
  /** Warriors with names of their own, and where they are (Law 14.2.2). The `warriors` there include them. */
  champions?: { name: string; at: Location | null }[];
  /** Warriors kept on the faction board, such as officers. */
  boxed: number;
  /** Warriors on the faction board by box, and by whose they are. Only for factions with such boxes. */
  boxes?: Record<string, Record<Seat, number>>;
  handCount: number;
  /** How many of them are frog cards, whose back is different. Only if there are any in the game (Law 16.2.2). */
  frogsInHand?: number;
  /** Only if the hand lies open for everyone (Law 11.2.3). */
  hand?: CardId[];
  clearingsRuled: number;
  /** Crafting pieces that can still be activated, by suit (Law 4.1.1). */
  crafting: Partial<Record<ClearingSuit, number>>;
  items: HeldItem[];
  play: CardId[];
  /** `cards` is null if you may only know how many there are. */
  piles: Record<string, { count: number; cards: CardId[] | null }>;
  /** What the faction's module shows to everyone. */
  summary: Json;
}

export interface HirelingView {
  seat: Seat;
  id: HirelingId;
  controller: Seat | null;
  /** Control markers. */
  left: number;
  /** Pieces that are not on the map, by name. */
  supply: Record<string, number>;
  /** Warriors on its card. */
  boxed: number;
  /** Cards that lie open on it. */
  cards?: CardId[];
  /** Items on its card. */
  items: HeldItem[];
  /** What its module shows, which is all there is to know. */
  summary: Json;
}

/** `ignored` are those the other side needn't take (Law 4.3.5.3). */
export interface SideRoll extends Hits {
  ignored: number;
}
export interface BattleView {
  attacker: Seat;
  defender: Seat;
  /** The attacker treats this seat's warriors as its own. */
  ally: Seat | null;
  /** Whose warriors fight for the defender, and take hits after the defender's own (Law 16.2.2.1.1, 17.2.5). */
  guards?: Seat[];
  /** The attacker's hits move warriors instead of removing them (Law 17.6.1.1). */
  banishes?: true;
  at: ClearingId;
  stage: string;
  /** The most hits each side's die can deal, with the warriors and swords that are there now (Law 4.3.3.1). */
  most: { attacker: number; defender: number };
  /** What each side adds to that for certain, until the dice are rolled (Law 4.3.5). */
  sure?: { attacker: NamedHits[]; defender: NamedHits[] };
  /** The defender will take an extra hit for it, as it stands now (Law 4.3.5.2). */
  defenseless?: true;
  /** What keeps a side from dealing any of them, by name, such as Looters (Law 14.2.5). */
  stoppedBy?: { attacker?: string; defender?: string };
  dice: [number, number] | null;
  /** How each side comes to its hits, once the dice are rolled. */
  rolls: { attacker: SideRoll; defender: SideRoll } | null;
  /** Hits each side will deal, once the dice are rolled. */
  hits: { attacker: number; defender: number } | null;
}

/** Everything one viewer may know. `you` is null for a spectator. */
export interface PlayerView {
  you: Seat | null;
  mapId: string;
  /** What was dealt or placed on that map, for `mapFor` (Law 25). */
  terrain?: Terrain;
  /** The setup cards that nobody has chosen yet (Law 19.8.2). */
  draft?: DraftCard[];
  turn: { seat: Seat; number: number; phase: Phase };
  targetScore: number;
  seats: SeatView[];
  clearings: ClearingView[];
  /** Only if some faction has one. */
  ownClearings?: OwnClearingView[];
  /** Tokens in forests, if there are any (Law 15.2.1). */
  forests?: Record<ForestId, PieceView[]>;
  /** Warriors in forests, by whose they are, if there are any (Law 18.2.4). */
  camps?: Record<ForestId, Record<Seat, number>>;
  /** Where nothing can be placed or moved any more, if that is anywhere (Law 26.6.2). */
  scorched?: ClearingId[];
  pawns: Record<Seat, Location>;
  itemSupply: ItemPiece[];
  hand: CardId[];
  /** What your faction's module shows to you alone. */
  own: Json;
  deckCount: number;
  /** The card on top has the back of a frog card (Law 16.2.2). */
  frogOnDeck?: true;
  discard: CardId[];
  /** Discarded frog cards, top last (Law 16.2.3). Only if there are any in the game. */
  pond?: CardId[];
  /** Dominance cards anyone may take (Law 3.3.3). */
  available: CardId[];
  /** Face down next to the Black Market. Whoever put a card there still knows it. Only with that landmark. */
  market?: { by: Seat | null; card: CardId | null }[];
  /** The building in the slot of the Elder Treetop. */
  treetop?: { seat: Seat; name: string };
  /** Kinds of items that lie on the card of the Legendary Forge. They are in `itemSupply` too. */
  forge?: Item[];
  battle: BattleView | null;
  /** `as` is the hireling that a player decides for. */
  waitingOn: { seat: Seat; as?: Seat; kind: string; lawRef: string }[];
  decisions: Decision[];
  winners: Seat[];
  /** Those in play (Law 22). Their `seat` is what pieces and rulers name. */
  hirelings?: HirelingView[];
  /** Spaces with a hireling marker, and how many hirelings each player takes at the end of their turn (Law 22.1.1). */
  hiring?: { markers: number[]; earned: Record<Seat, number> };
}
