import type { CardId, FactionEvent, FactionId, Option, Seat, SeatView, Suit } from '@root/engine';
import type { ComponentType } from 'react';

/** Drawn around 0,0 with a radius of about 1. */
export interface Shape {
  path: string;
  /** How far below the middle a number has to go. */
  labelShift: number;
}

export interface PieceLook {
  one: string;
  many: string;
  /** In a 24 by 24 box, filled, with holes by the even-odd rule. */
  icon: string;
  /** Drawn on top of it, in the middle, for a piece that belongs to a suit. */
  suit?: Suit;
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
  /** The current turn is this seat's. */
  isTurn: boolean;
  onCard: (card: CardId) => void;
  clearing: (id: string) => string;
  /** Where each of the seat's buildings and tokens is. */
  places: { name: string; at: string }[];
}

/** Everything the client knows about one faction. Shared code asks for it here and never names a faction. */
export interface FactionUi {
  id: FactionId;
  name: string;
  /** Matches the --color-player-* tokens. */
  color: 'orange' | 'blue' | 'green' | 'grey';
  shape: Shape;
  /** Drawn on the shape. Like `PieceLook.icon`. */
  emblem: string;
  /** For the lobby. */
  intro?: { style: string; difficulty: string };
  /** Buildings and tokens, by the names that the engine uses. */
  pieces: Record<string, PieceLook>;
  /** For others who wait, by kind of decision. These are public, so they may not depend on anything else. */
  deciding: Record<string, string>;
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
  /** Warriors kept on the faction board, such as officers. */
  boxed?: { one: string; many: string };
  /** Why an option needs a second look before it is taken, or null. */
  warning?: (option: Option, seat: SeatView) => string | null;
  sentence: (e: FactionEvent, words: Words) => string | null;
  /** Always visible in the player's panel. */
  Strip?: ComponentType<PanelProps>;
  /** One click away. */
  Details?: ComponentType<PanelProps>;
}
