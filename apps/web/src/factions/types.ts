import type {
  CardId,
  Decision,
  DraftCard,
  FactionEvent,
  FactionId,
  Option,
  PlayerView,
  PublicEvent,
  Seat,
  SeatView,
  Suit,
} from '@root/engine';
import type { ComponentType } from 'react';
import type { Rule } from '../lib/basics.ts';

/** Drawn around 0,0 with a radius of about 1. */
export interface Figure {
  path: string;
  /** Its official colour, which it has together with a black outline. */
  fill?: string;
  /** The colour of that outline, for a figure as dark as the ones around it. */
  outline?: string;
}

/** A piece cut from wood: its outline, and the face printed on it as thin lines and filled areas. Around 0,0 as well. */
export interface Wooden {
  body: string;
  lines?: string;
  fills: string;
  /** The colour of that face, if it isn't black. */
  print?: string;
}

export interface Painted {
  d: string;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  transform?: string;
}

export interface PieceLook {
  one: string;
  many: string;
  /** In a 24 by 24 box, filled, with holes by the even-odd rule. In parts, where it is printed in colours: these may
   * reach 3 beyond the box, where the piece ends. */
  icon: string | readonly Painted[];
  /** The colour of the piece, if it isn't its faction's. */
  tile?: string;
  /** Drawn on top of it, in the middle, for a piece that belongs to a suit. */
  suit?: Suit;
  /** Printed beside the picture, which is then smaller: what it is worth. */
  value?: number;
  /** What tells it from another with the same name, where its owner chooses between them. */
  detail?: string;
  /** What it is one kind of, if that is what its owner chooses from: "plot". */
  sort?: string;
  /** The action that a card put down on it is for. */
  takesCardFor?: string;
}

/** What a faction's own words need. `seat` is whoever plays it. */
export interface Words {
  seat: string;
  player: (seat: Seat) => string;
  card: (id: CardId) => string;
  clearing: (id: string) => string;
}

export interface PanelProps {
  seat: SeatView;
  /** What only this player knows about their own board (`secrets` in the engine), or null on anybody else's. */
  own: PlayerView['own'];
  /** The current turn is this seat's. */
  isTurn: boolean;
  /** Which part of it, or null outside the seat's own turn. */
  phase: PlayerView['turn']['phase'] | null;
  /** Their turn will still end with drawing cards. */
  willDraw: boolean;
  onCard: (card: CardId) => void;
  clearing: (id: string) => string;
  /** Where each of the seat's buildings and tokens is. */
  places: { name: string; at: string }[];
  /** The factions that are left, while they are being drafted. */
  draft?: DraftCard[] | undefined;
  /** Everybody else, in turn order. */
  others: { seat: Seat; faction: FactionId; name: string }[];
}

/** One way to score, and the points it brings the first time, the second time, and so on. */
export interface ScoreRow {
  what: string;
  piece?: { kind: 'building' | 'token'; name: string };
  points: number[];
}

/** What an action does, and where the Law of Root says so. */
export interface Explained {
  text: string;
  /** The same in the few words that the printed board has room for. Always in sight on this one, too. */
  brief?: string;
  law: string;
}

/** Everything the client knows about one faction. Shared code asks for it here and never names a faction. */
export interface FactionUi {
  id: FactionId;
  name: string;
  /** Matches the --color-player-*, --color-wooden-* and --color-tile-* tokens. */
  color:
    | 'orange'
    | 'blue'
    | 'green'
    | 'grey'
    | 'yellow'
    | 'teal'
    | 'rose'
    | 'plum'
    | 'red'
    | 'steel'
    | 'brown'
    | 'moss'
    | 'black'
    | 'magenta'
    | 'gold'
    | 'corn'
    | 'pink'
    | 'umber';
  /** Its official figure, or a shape for a faction without one. */
  figure: Figure;
  /** Its warriors or pawn on the table. Without it, the figure stands for them. */
  wooden?: Wooden;
  /** Its warriors with names of their own: a flag that is drawn onto an ordinary one, or a piece of its own. */
  champions?: Record<string, { flag: string } | Wooden>;
  /** Its warriors move through forests. Those of others who are there are prisoners. */
  roams?: true;
  /** Whether there is an official picture of what its board is printed on. */
  hasBack?: boolean;
  /** Otherwise, the sign printed all over its board, about 18 wide, around 0,0. */
  motif?: string;
  /** Its clearing that isn't on the map, as the engine calls it and in the middle of a sentence: "the Burrow". */
  ownClearing?: { id: string; name: string };
  /** For the lobby. */
  intro?: { style: string; difficulty: string };
  /** Buildings and tokens, by the names that the engine uses. */
  pieces: Record<string, PieceLook>;
  /** For others who wait, by kind of decision. These are public, so they may not depend on anything else. */
  deciding: Record<string, string>;
  /** What comes next while a bot plays its turn by itself. Null while it decides something else. */
  next?: (kind: string, summary: SeatView['summary']) => string | null;
  /**
   * Names for actions, for a button that covers several options and for those that are unavailable. Buttons are in
   * this order.
   */
  actions: Record<string, string>;
  /** What an amount spread over several places is for, by action, such as "choose which 3 wood to use". */
  spreads?: Record<string, (total: number) => string>;
  /** "Recruit column", for piles of cards. */
  piles: Record<string, string>;
  /** Those that only their owner may look at. The owner has them beside the hand. */
  secretPiles?: string[];
  /** The one that takes what everybody discards, in place of the discard pile. */
  discards?: string;
  /** The one for cards that were only shown, and lie open until the Evening. */
  reveals?: string;
  /** The one with cards that the others can buy. */
  market?: string;
  /** The one that never holds more than a card. */
  onlyCard?: string;
  /** What happens to a card that goes into a pile, if it isn't simply added to it: "revealed Anvil (Fox)". */
  intoPile?: Record<string, { did: string; end: string }>;
  /** What the others can do with its board, by action: a name for it, and what it is good for. */
  forOthers?: Record<string, { name: string; text: string }>;
  /** A Clockwork bot: it has no hand and crafts without crafting pieces (Rootbotics 1.1, 2.8). */
  isBot?: true;
  /** Its hand always lies open, so everybody sees what it draws. */
  openHand?: true;
  /** What to say when warriors of any player go into, between or out of the boxes on its board. One or more in a row. */
  kept?: (
    events: Extract<PublicEvent, { type: 'warriorsKept' }>[],
    words: Words,
    previous?: PublicEvent,
  ) => string | null;
  /** Warriors kept on the faction board, such as officers. `gone` is for those that pay for something: "spent". */
  boxed?: { one: string; many: string; came?: string; gone?: string };
  /** Actions that are about another player and can still be taken back, so they need no second look. */
  undoable?: string[];
  /** The panel shows this faction's items, because they are more than crafted ones. */
  usesItems?: true;
  /** What it fights with, if it has no warriors. Empty if the most hits it can roll say it all. */
  strength?: (own: Pick<SeatView, 'items' | 'summary'>) => string;
  /** What then limits the hits it can roll. */
  limit?: { by: string; only: (hits: number) => string };
  /** Why it can't roll any hits, if that isn't for want of warriors. */
  unarmed?: string;
  /** What it pays to craft, if its crafting pieces aren't used up by it. */
  craftsWith?: (icons: number) => string;
  /** Why an option needs a second look before it is taken, or null. */
  warning?: (option: Option, seat: SeatView) => string | null;
  /** What a choice in this question means, if its name doesn't say so. Shown with the question. */
  meaning?: (decision: Decision, seat: SeatView) => string | null;
  sentence: (e: FactionEvent, words: Words) => string | null;
  /** An event of its own that everybody should know about, for the summary at the start of their turn. */
  notable?: (e: FactionEvent) => string | null;
  /** The player's own board, which is what they play with. The others see the `Strip`, and this when they open it. */
  Board?: ComponentType<PanelProps>;
  /** What the actions printed on it do. */
  explains?: Record<string, Explained>;
  /** What the parts of it are for, by the name that its `Heading` has. */
  parts?: Record<string, Explained>;
  /** What its pieces on the map do, by name, by `sort`, or by what the names of several begin with ("garden-fox"). Also of
   * its `pawn` and its champions, and `prisoner` for warriors that it holds. */
  onMap?: Record<string, Explained>;
  /** Decisions of its own that come after drawing cards in the Evening. */
  afterDrawing?: string[];
  /** Actions that this board has a place for, besides whatever is about a card, an item or a place on the map. */
  onBoard?: string[];
  /** What to know about it before a first game, for the rules sheet. */
  basics?: Rule[];
  /** What it scores with, for the same sheet. */
  scores?: ScoreRow[];
  /** What is dealt out with its setup card in a draft: which picture it has, and its name. */
  dealtBeside?: { card: (id: string) => CardId; name: (id: string) => string };
  /** What the choices before the first turn are about, by kind of decision. */
  setup?: Record<string, string | ((view: PlayerView) => string)>;
  /**
   * How to begin, for the player's first turn. By kind of decision, or by phase for `turn.action`, which every phase
   * may use.
   */
  firstTurn?: Record<string, string>;
  /** For the turns right after that: what is worth knowing about an action, the most important one first. Null for nothing. */
  soon?: Record<string, string | ((seat: SeatView, options: Option[]) => string | null)>;
  /** What only it can do: everything that the printed board has along its top. Together up to 300 letters, or three lines. */
  abilities?: (
    summary: unknown,
    settingUp: boolean,
  ) => {
    name: string;
    text: string /** Its `Strip` says it already. */;
    isOnStrip?: boolean /** Its `Board` does. */;
    isOnBoard?: boolean;
  }[];
  /** What else to know about its state, when somebody asks for more. */
  more?: (summary: unknown) => { name: string; text: string }[];
  /** Which one of its kind they play, to go with the faction's name. */
  variant?: (summary: unknown) => string | null;
  /** What to call it beside its variant, if that already tells it from another faction. */
  nameWithVariant?: string;
  /** Always visible in the player's panel. */
  Strip?: ComponentType<PanelProps>;
  /** One click away. */
  Details?: ComponentType<PanelProps>;
}
