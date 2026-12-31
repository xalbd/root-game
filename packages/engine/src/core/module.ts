import type { Automaton } from './automaton.ts';
import type { Decision, Option, Unavailable } from './decisions.ts';
import type { FactionEvent, GameEvent, NamedHits, RemovalCause, RemovedGroup } from './events.ts';
import type {
  CardId,
  CardSuit,
  ClearingId,
  ClearingSuit,
  FactionId,
  ForestId,
  Frame,
  GameState,
  HirelingId,
  Item,
  ItemPiece,
  ItemZone,
  Json,
  LandmarkId,
  Location,
  Phase,
  PieceKind,
  Seat,
  Suit,
} from './types.ts';

/** A state together with the rules that apply to it. Every query takes one, and a `Ctx` is one. */
export interface Game {
  readonly s: GameState;
  readonly rules: Rules;
}

/** The only way rules may change the game. Belongs to one frame, the one that is running or being answered. */
export interface Ctx extends Game {
  /** Rises with every answer. Decisions asked now belong to it. */
  readonly version: number;
  /** Apply an event and record it. Ignored once somebody has won, since winning is immediate (Law 3.1). */
  emit(e: GameEvent): void;
  /** Start a nested rule on top of everything else. This frame resumes when it pops. */
  push(kind: string, step: string, data?: Json): void;
  /** End this frame. */
  pop(): void;
  /** Change this frame's step, even if others are now above it. */
  goto(step: string, data?: Json): void;
  ask(d: Omit<Decision, 'id'>): void;
  /** A whole number from 0 up to, but not including, `bound`. */
  random(bound: number): number;
  shuffle<T>(items: readonly T[]): T[];
}

export interface FrameHandler {
  /** Run until something is asked, pushed, popped or moved to another step. */
  enter(c: Ctx, f: Frame): void;
  answer?(c: Ctx, f: Frame, d: Decision, o: Option, param: Json | undefined): void;
}
export type Handlers = Record<string, FrameHandler>;

export interface Rules {
  handlers: Handlers;
  factions: Record<FactionId, FactionModule>;
  effects: Record<string, EffectModule>;
  landmarks: Record<LandmarkId, LandmarkModule>;
  hirelings: Record<HirelingId, HirelingModule>;
}

/** `all` sees the cards, only the `owner` does, or `none`, as in a face-down deck. Everyone knows the count. */
export type PileVisibility = 'all' | 'owner' | 'none';

/** `isHidden` if only the owner sees it. */
export type PieceFace = { name: string; isHidden: boolean };

/** Everything the rest of the game needs to know about a faction. `S` is its own state, `E` its own events. */
export interface FactionModule<S extends Json = Json, E extends FactionEvent = FactionEvent> {
  id: FactionId;
  /** Factions that can't be in the same game, and the Law number that says so. */
  notWith?: Record<FactionId, string>;
  /** The faction that it is a second one of, with the same board and other pieces (Law 9.7). */
  secondOf?: FactionId;
  /** For a Clockwork bot, which no person can play. It has no hand, and nobody can surprise it (Rootbotics 2.8). */
  automaton?: Automaton;
  /** The letter on the faction board (Law 5.1.7). */
  setupOrder: string;
  /** With a sword on its setup card (Law 19.8.2). */
  isMilitant?: true;
  /** What is dealt out beside its setup card. Its `setup` gets that as `beside` (Law 19.8.2.3, 19.8.2.4). */
  dealtBeside?: { of: (g: Game) => string[]; count: number };
  /** Its setup starts in a corner clearing (Law 5). */
  startsInCorner?: true;
  /**
   * Faction pieces (Law 1.5.2). All but a pawn start in the supply. Those that `leavesForGood` never return to it
   * from the map (Law 11.2.5.1). `craftsAs` is the name in the ids of its crafters, if both sides of a token share it.
   */
  pieces: Record<string, { kind: PieceKind; count: number; leavesForGood?: true; craftsAs?: string }>;
  /**
   * Some of `pieces`: warriors with names of their own. They count as warriors, but nobody can replace them. One that
   * `staysPut` can only be removed by a battle, and only its own faction moves it (Law 14.2.2). Those that `fallLast`
   * are only hit once no others are left (18.2.5).
   */
  champions?: { names: string[]; staysPut?: true; fallLast?: true };
  /** Its warriors can move in and out of forests, whoever rules (Law 18.2.4). */
  roams?: true;
  /** Its items don't lie in a Crafted Items box, so nobody else can take them (Law 9.5.4, 14.2.4, 14.2.5). */
  keepsItems?: true;
  /** Boxes that hold warriors, also those of others (Law 11.2.4). They start empty. */
  boxes?: string[];
  /**
   * A clearing beside the map that only this faction's pieces can be in, and that it always rules (Law 12.2.2). It has
   * no suit and no slots. Its id must not be one of the map's.
   */
  ownClearing?: { id: ClearingId; name: string; nextTo(g: Game, seat: Seat): ClearingId[] };
  /** The hand lies open for everyone (Law 11.2.3). */
  openHand?: true;
  /** The faction's own piles of cards. They start empty. */
  piles?: Record<string, PileVisibility>;
  /** The pile where every card that anyone spends or discards goes first (Law 10.2.6). */
  takesDiscards?: string;
  initial(): S;
  /** The frame that sets the faction up, with `{ seat }` as its data. */
  setup?: string;
  /** The frame for each phase of the faction's turn. The turn's owner is `c.s.turn.seat`. */
  phases: Partial<Record<Phase, string>>;
  /**
   * When the turn itself offers crafted effects that can be used at any time in a phase. Default `both`. Choose
   * `start`, `end` or `none` if the phase ends or starts with a menu that includes `sharedActions`.
   */
  offers?: Partial<Record<Phase, 'both' | 'start' | 'end' | 'none'>>;
  /** Handlers for every frame above and any that they push. Prefix the names with the faction's id. */
  frames: Handlers;
  /** Every piece that can be activated to craft (Law 4.1.1), including those already activated. */
  crafters(g: Game, seat: Seat): Crafter[];
  /** The most pieces that can be activated for one card, if something else limits it (Law 11.5.3). */
  craftLimit?(g: Game, seat: Seat): number;
  /** If activating a crafting piece takes more than remembering it for this turn (Law 9.2.1). */
  activate?(c: Ctx, seat: Seat, ids: string[]): void;
  /** Apply one of the faction's own events to its own state, in place. */
  evolve(own: S, e: E): void;
  /** What a viewer may know about an own event. List every type, and throw on others. */
  redact(e: E, isOwner: boolean): FactionEvent;
  /** Whether an own event tells the others something they could not know, so that it can't simply be undone. */
  reveals?(e: E): boolean;
  /** What is on the hidden or turned side of a piece on the map (Law 13.2.2.1), for its owner or for everyone else. */
  faceOf?(g: Game, seat: Seat, name: string, at: ClearingId, isOwner: boolean): PieceFace | null;
  /** What everyone may know about `own`. Name each field, and never copy the state across. */
  summary(g: Game, seat: Seat): Json;
  /** What only the owner may know. */
  secrets?(g: Game, seat: Seat): Json;
  /**
   * `own` as somebody else may imagine it, with everything that `secrets` tells dealt out again by `mixed`. Bots think
   * with it, so nothing in the result may depend on how things really are.
   */
  imagined?(own: S, mixed: <T extends string>(items: T[]) => T[]): S;
  /**
   * For bots: what its position promises for later turns, in victory points. `rounds` is a guess at how many turns it
   * still has. A bot also asks it about others, on a table it has imagined, so it may look at everything there.
   */
  prospects?(g: Game, seat: Seat, rounds: number): number;
  /** For bots: how much more often than others they take these actions when they play on without thinking. Default 1. */
  habits?: Record<Option['action'], number>;
  hooks?: Hooks;
}

/** A piece to craft with. `suits` is empty if its place has none. */
export interface Crafter {
  /** Unique among the seat's crafters. */
  id: string;
  suits: ClearingSuit[];
  /** Where it is on the map, if it is there. */
  at?: ClearingId;
  /** What it is, if it isn't one of the player's own pieces. */
  name?: string;
}

/** A crafted card with an effect. Items need no module. */
export interface EffectModule {
  /** Matches `effect` in the card data. */
  id: string;
  /** For an immediate effect (Law 4.1.2). The card is discarded once everything this starts has ended. */
  craft?(c: Ctx, self: Self): void;
  /** Where `craft` removes every enemy piece, so that a player can be told beforehand what that sets off. */
  clears?(g: Game): ClearingId[];
  /** For a lasting effect, in force while the card is in the play area (Law 4.1.3). */
  hooks?: Hooks;
  frames?: Handlers;
  /** An immediate card that is shuffled into the deck instead of discarded. */
  reshuffles?: true;
  /** Nobody can craft two cards of the same family. In the singular, such as "Friend". */
  family?: string;
  /** Warriors that lie on the card are kept in this box of its owner. */
  box?: string;
  /** When the card leaves the play area, whoever makes it. */
  leave?(c: Ctx, seat: Seat): void;
}

/** What a landmark on the map lets everyone do (Law 24). `content/landmarks.ts` has what it changes about the map. */
export interface LandmarkModule {
  id: LandmarkId;
  /** Each seat is the owner in turn, whether or not it has pieces there. */
  hooks?: Hooks;
  frames?: Handlers;
  /** After a player has placed it. */
  placed?(c: Ctx, at: ClearingId): void;
}

/**
 * One side of a hireling card (Law 22). It is like a faction without cards, points or turns: whoever controls it makes
 * its choices. `hooks` are the abilities of its own pieces, and those that are always active.
 */
export interface HirelingModule<S extends Json = Json, E extends FactionEvent = FactionEvent>
  extends FactionModule<S, E> {
  /** What its controller can do or gains, each with a `phaseAction` of its own at most (Law 22.2). */
  controls?: Hooks[];
  /** The frame for whoever takes control, with `{ seat }`, the hireling, as its data (Law 22.2.1). */
  whenHired?: string;
}

/** `name` begins a sentence, such as "The Marquise's keep". */
export type Forbidder = { name: string; lawRef: string };

/** Whose hook is called. `card` is null for the hooks of a faction and of a landmark. */
export interface Self {
  seat: Seat;
  card: CardId | null;
  landmark?: LandmarkId;
  /** The hireling that `seat` controls, and which of its `controls` this is. */
  hireling?: { id: HirelingId; seat: Seat; part: number };
}

/**
 * Where a faction or a crafted card changes the shared rules. Leave out what doesn't apply. Hooks that answer for the
 * owner's side of a battle are only asked if the owner fights in it. The reactions are asked whoever is involved. Only
 * those that take a `Ctx` may change the game.
 */
export interface Hooks {
  /* The map */
  /** What a clearing counts as because of the owner's pieces (Law 16.2.1.1), or null. Only asked of factions. */
  suitsHere?(g: Game, self: Self, at: ClearingId, printed: Suit): ClearingSuit[] | null;
  /** Law 7.2.2. */
  winsRuleTies?(g: Game, self: Self, at: ClearingId): boolean;
  /** Rules here whoever else is there (Law 10.2.4). Comes before ties. */
  alwaysRules?(g: Game, self: Self, at: ClearingId): boolean;
  /** What stops another seat from placing any piece here (Law 6.2.2, 13.7.2), or null. */
  forbidsPlacing?(g: Game, self: Self, who: Seat, at: ClearingId): Forbidder | null;
  /**
   * What stops another seat from activating, placing, taking, removing or flipping any piece here outside of battle
   * (Law 17.2.3), or null.
   */
  forbidsChanges?(g: Game, self: Self, who: Seat, at: ClearingId): Forbidder | null;
  /** The piece of the owner here that a Clockwork bot removes instead of placing or leaving (Rootbotics 11.8.2), or null. */
  tripsBots?(g: Game, self: Self, who: Seat, at: ClearingId): string | null;
  /** Whether `who` can't be battled here (Law 22). Asked of everybody. */
  forbidsBattle?(g: Game, self: Self, who: Seat, at: ClearingId): boolean;
  /** Whoever attacks the owner has to spend a matching card first (Law 22.2), because of what has this name. */
  tollToBattle?: string;
  /** Whether nobody else can remove the pieces of `who` here, not even outside of battle. Asked of everybody. */
  shelters?(g: Game, self: Self, who: Seat, at: ClearingId): boolean;
  /** What stops another seat from moving any piece out of here (Law 13.7.2), or null. A Slip ignores it (9.4.2). */
  forbidsLeaving?(g: Game, self: Self, who: Seat, at: ClearingId): Forbidder | null;
  /** Nobody ever scores for removing the owner's buildings and tokens. */
  isWorthless?: true;
  /** Nobody scores for removing the owner's pieces with these names. */
  scoresNothing?(g: Game, self: Self): string[];
  /** How much each of the owner's tokens counts towards rule. Without this, it doesn't. */
  tokensRule?: number;
  /** Clearings with the owner's crafting pieces are adjacent for them. */
  linksCrafters?: true;
  /** Rivers are paths for `who` now (Law 11.2.2, 11.2.7.2). Asked of every seat, whoever `who` is. */
  makesRiversPaths?(g: Game, self: Self, who: Seat): boolean;
  /** Needs no rule to move along a river (Law 11.2.2). */
  swims?: boolean;
  /** Whether `who` treats this faction's warriors as their own now (Law 11.2.7.3). */
  fightsFor?(g: Game, self: Self, who: Seat): boolean;
  /** Needs no rule for this move. */
  ignoresRule?(g: Game, self: Self, from: ClearingId, to: ClearingId): boolean;
  /** Law 9.2.3. */
  movesWithoutRule?(g: Game, self: Self): boolean;
  /**
   * For a faction whose moves cost or carry something extra (Law 9.2.9.2.2, 9.2.9.3.2). Crafted cards use these too,
   * so what only the faction's own action costs (9.5.1) belongs in its menu.
   */
  ownMoves?: {
    options(g: Game, self: Self, from: ((at: ClearingId) => boolean) | undefined): Option[];
    take(c: Ctx, self: Self, o: Option, param: Json | undefined): void;
  };

  /** How many building slots something of the owner covers here. */
  coversSlots?(g: Game, self: Self, at: ClearingId): number;

  /* Cards and points */
  /** The owner may spend or reveal one card of this suit as another, once each turn, or by discarding this card. */
  wild?: { suit: CardSuit; per: 'turn' | 'card' };
  /** What crafting an item scores, instead of the printed points (Law 7.2.3, 7.8.1). */
  itemPoints?(g: Game, self: Self, printed: number): number;
  /** Points for crafting any item, on top of the others (Law 7.2.3, 14.2.3). */
  itemBonus?: { points: number; reason: string };
  /** Its defending warriors go somewhere else than into the supply (Law 10.2.3). */
  keepsFallen?: true;
  /** What the owner can craft with besides their own pieces. It is used up by it. */
  extraCrafters?(g: Game, self: Self): Crafter[];
  useCrafter?(c: Ctx, self: Self, id: string): void;
  /** What the owner may do with a card that brought them an item, instead of discarding it. */
  insteadOfDiscarding?(g: Game, self: Self, card: CardId): Pick<Trigger, 'kind' | 'step' | 'data'> | null;
  /** After another player, `who`, has crafted an item. */
  onOthersItem?(g: Game, self: Self, who: Seat): Trigger[];
  /** What the owner may do instead of drawing these cards into their hand, or null. */
  insteadOfDrawing?(g: Game, self: Self, count: number): Pick<Trigger, 'kind' | 'step' | 'data'> | null;
  /** Takes an item from a ruin in a way of its own (Law 14.2.4). */
  takesItem?(c: Ctx, seat: Seat, item: ItemPiece, from: ItemZone): void;
  /** Does something else with a crafted item than taking it for its points (Law 14.2.3). It is still in the supply. */
  onItemCrafted?(c: Ctx, self: Self, item: ItemPiece, printed: number): void;
  /** A dominance card joins another player instead of setting a goal of its own (Law 9.2.8). */
  formsCoalitions?: boolean;
  /** Runs when the coalition has been formed (Law 9.2.9.3.4). */
  onCoalition?(c: Ctx, self: Self, partner: Seat): void;

  /* Battle */
  /** Law 9.2.6, 9.2.9.2.3, 14.2.5. Default, also if undefined: warriors there, including an ally's. */
  maxRolledHits?(g: Game, self: Self, b: Battle): number | undefined;
  /** The name of what keeps this seat from dealing any rolled hits (Law 14.2.5). */
  stopsRolledHits?(g: Game, self: Self, b: Battle): string | undefined;
  /** As attacker: whose warriors they may treat as their own (Law 9.2.9.2.3). `onBattleStart` asks. */
  mayBorrowFrom?(g: Game, self: Self, b: Pick<Battle, 'attacker' | 'defender' | 'at'>): Seat[];
  /** Whether this seat's warriors must fight on a side of somebody else's battle, and on which (Law 17.2.5). */
  joinsBattle?(g: Game, self: Self, b: Pick<Battle, 'attacker' | 'defender' | 'at'>): SideName | null;
  /** As defender: whose warriors they add to their own, if there are any (Law 16.2.2.1.1). */
  addsDefenders?(g: Game, self: Self, b: Pick<Battle, 'attacker' | 'defender' | 'at'>): Seat[];
  /** Law 9.2.4. Default: no warriors there. */
  isDefenseless?(g: Game, self: Self, b: Battle): boolean;
  /** As defender (Law 8.2.2). The name of what does it, or undefined. */
  takesHighRoll?(g: Game, self: Self, b: Battle): string | undefined;
  /** Hits this always adds (Law 4.3.5.1, 7.8.3). Null on the side it doesn't apply to. */
  extraHits?(g: Game, self: Self, b: Battle): NamedHits | null;
  /** The name of what ignores the first hit this side takes in a battle, also from an ambush (Law 14.7.7). */
  ignoresFirstHit?(g: Game, self: Self, b: Battle): string | undefined;
  /** As attacker. The defender is then not asked for an ambush. */
  ignoresAmbush?(g: Game, self: Self, b: Battle): boolean;
  /**
   * Hit warriors that move into a forest instead of being removed (Law 18.2.6, 18.5.1.4.4). `lost` is what is still to
   * be removed, and `b.fled` who goes already. The owner of the hook chooses one of the ways, and is asked again.
   */
  divertsHits?(g: Game, self: Self, b: Battle, lost: RemovedGroup[]): Diversion | null;
  /** Takes hits in a way of its own (Law 22.2), besides whatever `absorbs` them. */
  takesHits?(c: Ctx, self: Self, count: number): void;
  /** What can absorb hits, in the order the groups must be used up (Law 9.2.7, 9.2.9.2.4). */
  absorbs?(g: Game, self: Self, b: Battle): HitTarget[][];
  /** How many hits it takes to remove one of the owner's buildings. */
  hitsPerBuilding?(g: Game, self: Self): number | undefined;
  /** As defender: a matching card or the owner's own card can be spent to ambush for this many hits. */
  ambushesFor?: number;
  /** As attacker: hits that land before the dice are rolled. */
  hitsBeforeRoll?(g: Game, self: Self, b: Battle): NamedHits | null;
  /** Something the player may choose to do, once per battle (Law 4.3.2, 4.3.4). */
  battleAction?: {
    when: 'beforeRoll' | 'afterRoll';
    /** If only one side can use it. */
    side?: SideName;
    /** The player has to, if there is anything to choose. */
    must?: true;
    /** It can be used again and again (Law 14.7.1). */
    repeats?: true;
    /** Empty if it can't be used now. */
    options(g: Game, self: Self, b: Battle): Option[];
    /** For cards from the hand: what to say without one that fits, so that being asked tells nothing. */
    askedAnyway?(g: Game, self: Self, b: Battle): string | null;
    /** Change `b.sides` with `addHits` and `ignoreHits`. */
    use(c: Ctx, self: Self, b: Battle, o: Option, param: Json | undefined): void;
  };

  /** Whom the defender of somebody else's battle may enlist before the roll, or null (Law 26.5.2). */
  forDefender?: {
    /** By how much it raises the most hits that the defender can roll. */
    raises(g: Game, self: Self, b: Pick<Battle, 'attacker' | 'defender' | 'at'>): number | null;
    label: string;
    enlist(c: Ctx, self: Self): void;
  };

  /* Reactions. They are asked right after the event, and what they return is resolved one after another. */
  onRemoved?(g: Game, self: Self, r: Removal): Trigger[];
  /** The same, but only once everything else that the removal set off is done. */
  afterRemoved?(g: Game, self: Self, r: Removal): Pick<Trigger, 'kind' | 'step' | 'data'> | null;
  onMoved?(g: Game, self: Self, m: Movement): Trigger[];
  onPlaced?(g: Game, self: Self, p: Placement): Trigger[];
  /** Before the defender may ambush (Law 9.2.9.2.3). */
  onBattleStart?(g: Game, self: Self, b: Battle): Trigger[];
  /** Law 9.2.9.2.4. */
  onBattleEnd?(g: Game, self: Self, b: Battle): Trigger[];
  /** Points on top of one per enemy building and token (Law 7.8.4, 9.2.9.3.1). */
  removalPoints?(g: Game, self: Self, r: Removal): { points: number; reason: string } | null;
  /** The same for someone else, `by`, who removed pieces of this seat (Law 15.2.5). */
  pointsForRemover?(g: Game, self: Self, by: Seat, r: Removal): { points: number; reason: string } | null;

  /**
   * What someone else should know before they choose this option, because of the owner. One whole sentence, or null.
   * May only depend on what everyone knows. Only asked of factions and hirelings.
   */
  foretells?(g: Game, self: Self, who: Seat, o: Option): string | null;

  /**
   * What another player may do because of this faction, any number of times in their own turn and at any time (Law 13.2.4).
   * It joins every menu but one in the last step of a turn (1.4.3). Only asked of factions and hirelings.
   */
  forOthers?: {
    options(g: Game, self: Self, who: Seat): { options: Option[]; unavailable: Unavailable[] };
    /** Returns false if the option is another one's. */
    take(c: Ctx, self: Self, who: Seat, o: Option): boolean;
  };

  /** At the very start of Birdsong of any turn (Law 11.2.6). */
  onTurnStart?(g: Game, self: Self, who: Seat): Trigger[];

  /** When a phase of the owner's turn ends, after everything else in it. */
  onPhaseEnd?(g: Game, self: Self, phase: Phase): Trigger[];

  /* The owner's turn */
  /**
   * Something the player may choose to do, once per turn, at the start of a phase or at any time in it. With `menu`
   * they only find it among the other choices of a phase, and are never asked about it alone.
   */
  phaseAction?: {
    phase: Phase | 'every';
    at: 'start' | 'any' | 'menu';
    /** The player has to, if there is anything to choose. Only at the start. */
    must?: true;
    /** Any number of times. Only with `menu`. */
    repeats?: true;
    /** Empty if it can't be used now. May only depend on what everyone knows, so that being asked tells nothing. */
    options(g: Game, self: Self): Option[];
    use(c: Ctx, self: Self, o: Option, param: Json | undefined): void;
  };
}

export type Removal = {
  cause: RemovalCause;
  /** Everything that was just removed. It is no longer on the map. */
  pieces: RemovedGroup[];
  /** Set if an effect removed all enemy pieces from these clearings, which also hurts a pawn (Law 9.2.2.1). */
  wiped?: { by: Seat; clearings: ClearingId[] };
  /** Tells removals apart, so that the same warriors come back only once. */
  id: number;
  /** Who removed an enemy building from the slot of the Elder Treetop, if somebody did. */
  fromTreetop?: Seat;
};
export type Placement = Omit<Extract<GameEvent, { type: 'piecesPlaced' }>, 'type'>;
export type Movement = Omit<Extract<GameEvent, { type: 'piecesMoved' }>, 'type'>;

/** An effect that something set off: a frame to run, and what its player needs to know to order it. */
export type Trigger = {
  /** Whose pieces were removed or moved. In a battle that side chooses the order (Law 4.3.6). */
  because: Seat;
  kind: string;
  step: string;
  data: Json;
  label: string;
  /** It asks nothing and its result can't depend on other triggers, so it runs first and is never put in order. */
  independent?: boolean;
};

export type HitTarget =
  | {
      type: 'piece';
      seat: Seat;
      kind: 'warrior' | 'building' | 'token';
      name: string;
      count: number;
      /** Hits it takes to remove one, if that is more than one. Fewer do nothing. */
      each?: number;
    }
  | { type: 'item'; id: string; item: Item };

/** Different ways for a single warrior to go. */
export type Diversion = { lawRef: string; prompt: string; label: string; ways: Fled[] };
export type Fled = { seat: Seat; name: string; to: ForestId };

export type SideName = 'attacker' | 'defender';
/** The hits one side deals and has taken. */
export type BattleSide = {
  rolled: number;
  capped: number;
  /** What keeps this side from dealing any rolled hits (Law 14.2.5, 17.6.1.1). */
  stoppedBy?: string;
  extra: number;
  /** Hits by this side that the other side ignores (Law 4.3.5.3). */
  ignored: number;
  /** What named effects changed. Battles saved before this was recorded have none. */
  from?: NamedHits[];
  /** Hits taken so far in this battle, by what took them: see `targetKey`. */
  taken: Record<string, number>;
};
/** The battle in progress. It is the data of the `battle` frame. */
export type Battle = {
  attacker: Seat;
  defender: Seat;
  at: ClearingId;
  /** A seat whose warriors the attacker treats as its own (Law 9.2.9.2.3, 11.2.7.3). */
  ally: Seat | null;
  /** Seats whose warriors the defender adds. They take hits after the defender's own (Law 16.2.2.1.1, 17.2.5). */
  guards?: Seat[];
  /**
   * The attacker's hits move warriors instead of removing them, never hit anything else, and the defender's rolled hits
   * are ignored (Law 17.6.1.1).
   */
  banishes?: true;
  /** Who made the attacker fight. Buildings and tokens count as removed by them (Law 26.4.2). */
  instigator?: Seat;
  /** Who was enlisted by the defender, and by how much that raises the most hits they can roll (Law 26.5.2). */
  enlisted?: { seat: Seat; count: number };
  dice: [number, number] | null;
  sides: Record<SideName, BattleSide>;
  /** Battle actions already used, and who has finished with the current ones. */
  used: string[];
  passed: Seat[];
  /** The attacker lets the defender use effects first. */
  deferred: boolean;
  /** Hits of the ambush, if it isn't an ambush card. */
  ambushHits?: number;
  /** What the attacker had to spend to begin is paid. */
  paid?: true;
  /** What a card that the defender has spent for the higher roll was for. */
  highRoll?: string;
  /** Sides that have ignored their first hit (Law 14.7.7). */
  shielded?: SideName[];
  /** Hits each side has to take now, and how the ones who had a choice take them. */
  incoming: Record<SideName, number>;
  chosen: Partial<Record<SideName, Record<string, number>>>;
  /** Warriors that were hit just now and move into a forest instead of being removed. */
  fled?: (Fled & { by: Seat })[];
};

/** Where `Location` is a clearing. */
export const clearingAt = (l: Location): ClearingId | null => (l.at === 'clearing' ? l.clearing : null);
