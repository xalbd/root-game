import type { NamedHits } from './events.ts';
import type { CardId, ClearingId, FactionId, Item, Json, Location, PieceKind, Seat } from './types.ts';

/** The one input an option may need. Anything more complex is a follow-up decision. */
export type Param =
  | { type: 'count'; min: number; max: number }
  /**
   * Exactly `size` of them, or any number from `min` to `size`. `atMost` names groups of which only so many can be
   * chosen (Law 12.5.3.2), and `why` tells the player.
   */
  | {
      type: 'subset';
      size: number;
      min?: number;
      of: string[];
      keys?: ParamKeys;
      atMost?: { count: number; of: string[]; why?: string }[];
    }
  /** Exactly `total`, or any number from `min` to it. */
  | { type: 'allocate'; total: number; min?: number; max: Record<string, number>; keys?: ParamKeys };
/** What the keys of a subset or an allocation stand for, unless they are plain card or clearing ids. */
export type ParamKeys = Record<string, Subject>;

/**
 * One legal choice. `subject`, `from` and `to` say what it does on the table, so a client can offer it as a
 * button, as a click on the board, or as dragging the subject from one place to another.
 */
export interface Option {
  id: string;
  action: string;
  label: string;
  subject?: Subject;
  from?: Place;
  to?: Place;
  target?: Seat;
  /** The hireling it is about. */
  hireling?: Seat;
  /** What sets it apart from others that look the same, such as "1 extra boot". Short, because it is written on the map too. */
  note?: string;
  /** Why what this leads to could not be done as things stand, in a whole sentence. It may still be chosen. */
  obstacle?: string;
  /** A card this spends or gives, when that isn't the subject. */
  card?: CardId;
  /** Cards this costs when there is no choice between them. With a choice, they are in `param`. */
  spends?: CardId[];
  param?: Param;
  /** Pieces this uses up when there is no choice between them, so that a client can point at them. */
  costs?: Cost[];
  /** Victory points it is certain to score. */
  points?: number;
  /** Who will rule where, if that changes. One entry for each number of pieces from which on it is different. */
  rule?: RuleChange[];
  /** For a battle: what the dice may bring, before anyone plays a card. */
  battle?: BattleForecast;
  /** Choosing this makes the player fall into turmoil (Law 7.7), so a client should warn first. */
  causesTurmoil?: true;
  /** This move takes the Ferry (Law 25.3.5). */
  ferry?: true;
  /** What else it will cost or set off, in whole sentences. Added to every option by the `foretells` hooks. */
  consequences?: string[];
}
export interface BattleForecast {
  /** Who attacks, if it isn't whoever decides (Law 26.4.2). */
  attacker?: Seat;
  /** The most that a side's own die can deal (Law 4.3.3.1). */
  rolled: { attacker: number; defender: number };
  /** Hits that come on top for certain, by what gives them. */
  extra: { attacker: NamedHits[]; defender: NamedHits[] };
  /** One more hit for the attacker (Law 4.3.5.2). */
  defenseless: boolean;
  /** What gives the defender the higher roll (Law 8.2.2). */
  swappedBy: string | null;
  /** What ignores the first hit that a side takes (Law 14.7.7). Only if something does. */
  shields?: { attacker?: string | undefined; defender?: string | undefined };
  /** Whose warriors the attacker may treat as their own, and the most their die can then deal (Law 9.2.9.2.3). */
  helpers: { seat: Seat; rolled: number }[];
  /** Whose warriors fight on a side, whether anyone wants it or not (Law 16.2.2.1.1, 17.2.5). Counted in `rolled`. */
  joins?: { seat: Seat; side: 'attacker' | 'defender'; count: number }[];
  /** Hits move the defender's warriors and do nothing else, and the defender rolls none (Law 17.6.1.1). */
  banishes?: true;
  /** Whom the defender may enlist, and the most their die can then deal (Law 26.5.2). */
  enlists?: { seat: Seat; rolled: number }[];
  /** Whether the defender is allowed to play an ambush. Whether they hold one is nobody's business. */
  mayAmbush: boolean;
  /** Cards in the defender's hand, any of which might be one. */
  held: number;
  /** Those they could play here, if their hand lies open (Law 11.2.3). */
  ambushes?: CardId[];
  /** Crafted cards that either side may still use in it. */
  cards: { seat: Seat; card: CardId }[];
}
export interface RuleChange {
  at: ClearingId;
  /** If at least this many move. */
  from: number;
  ruler: Seat | null;
}
export interface Cost {
  subject: Subject;
  from: Place;
  count: number;
}
export type Subject =
  | { type: 'warrior'; seat: Seat }
  | { type: 'pawn'; seat: Seat }
  | { type: 'piece'; seat: Seat; kind: PieceKind; name: string }
  | { type: 'card'; card: CardId }
  | { type: 'item'; id: string; item: Item }
  /** A closed path (Law 25.4.2), as its two clearings with a dash. */
  | { type: 'path'; path: string };
export type Place =
  | Location
  | { at: 'hand'; seat: Seat }
  | { at: 'play'; seat: Seat }
  | { at: 'pile'; seat: Seat; pile: string }
  /** A seat's items. */
  | { at: 'items'; seat: Seat }
  /** Pieces not on the map. */
  | { at: 'supply'; seat: Seat }
  /** Warriors on a faction board. */
  | { at: 'box'; seat: Seat; box: string }
  | { at: 'deck' }
  | { at: 'discard' }
  | { at: 'pond' }
  | { at: 'available' }
  /** One of the cards next to the Black Market. */
  | { at: 'market'; slot: number };

/** An action the player might expect but can't take now, and why. */
export interface Unavailable {
  action: string;
  /** Which of several it is about, such as the card in the Decree. */
  note?: string;
  reason: string;
  lawRef: string;
}

/**
 * Why a place won't do that a player might try. One without `at` is about every other place, and one without `piece` or
 * `from` holds whichever it is. The most exact one counts.
 */
export interface Refused {
  action: string;
  piece?: string;
  from?: ClearingId;
  at?: ClearingId;
  reason: string;
  lawRef: string;
}

/** Stands for the name of a player in a prompt or a label, because names belong to the room. `namePlayers` puts them in. */
export const playerIn = (seat: Seat) => `{player ${seat}}`;
/** The same for a faction, whose name belongs to the interface. */
export const factionIn = (id: FactionId) => `{faction ${id}}`;
export const nameFactions = (label: string, nameOf: (id: FactionId) => string) =>
  label.replace(/\{faction ([^}]+)\}/g, (_, id) => nameOf(id));
export const namePlayers = (prompt: string, nameOf: (seat: Seat) => string) =>
  prompt.replace(/\{player (\d+)\}/g, (_, seat) => nameOf(Number(seat)));

/** The same for a clearing in a prompt, which the interface shows by its suit and number. */
export const clearingIn = (id: ClearingId) => `{clearing ${id}}`;
export const nameClearings = (prompt: string, nameOf: (id: ClearingId) => string) =>
  prompt.replace(/\{clearing ([^}]+)\}/g, (_, id) => nameOf(id));

export interface Decision {
  id: string;
  seat: Seat;
  /** The hireling that `seat` decides for (Law 22). Public. */
  as?: Seat;
  /** Public: other players see this, `as` and `lawRef`, and nothing else about the decision. */
  kind: string;
  lawRef: string;
  /** May name a player with `playerIn` and a clearing with `clearingIn`. */
  prompt: string;
  options: Option[];
  unavailable: Unavailable[];
  refused?: Refused[];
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
