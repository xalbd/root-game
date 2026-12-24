import type { Option } from '../../core/decisions.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { Item, Json, Seat } from '../../core/types.ts';

/** One of the Vagabond's own actions in Daylight (Law 9.5). */
export interface TurnAction {
  law: string;
  /** The menu checks for this item, and exhausts it before `take`. */
  pays?: Item;
  /** The item is only checked for, and `take` or what follows exhausts it. */
  paysLater?: true;
  /** How many of it this option uses up in all, if that is more than one. */
  uses?(g: Game, seat: Seat, o: Option): number;
  /** Also possible in a forest. */
  anywhere?: boolean;
  /** Not asked if the item or a clearing is missing. */
  options(g: Game, seat: Seat): Option[];
  /** Why there are no options. */
  otherwise(g: Game, seat: Seat): string;
  take(c: Ctx, seat: Seat, o: Option, param: Json | undefined): void;
}
