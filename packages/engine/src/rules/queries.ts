import { adjacentForests as nextTo } from '../content/forests.ts';
import { getCard, getClearing } from '../content/index.ts';
import { getLandmark } from '../content/landmarks.ts';
import { mapFor } from '../content/terrain.ts';
import { championsOf } from '../core/champions.ts';
import { controllerOf, hirelingSeats, sideOf } from '../core/hirelings.ts';
import { remembered } from '../core/memory.ts';
import type { Forbidder, Game } from '../core/module.ts';
import type {
  CardId,
  CardSuit,
  ClearingId,
  ClearingState,
  ClearingSuit,
  ForestId,
  HeldItem,
  Location,
  PieceGroup,
  Seat,
  Suit,
} from '../core/types.ts';
import { allSources, factionOf, first, isAutomaton, partiesOf, seatOf, some, sourcesOf } from './hooks.ts';

export { partiesOf };

/*
 * Questions about the board. Rules ask these and never read the board directly, so that a faction or a card only
 * has to change the answer.
 */

/** With the markers on it. */
export const mapOf = (g: Game) => mapFor(g.s.setup.map, g.s.terrain);
/** On the map. One that belongs to a faction (Law 12.2.2) is only in `clearingsFor`. */
export const clearingsOf = (g: Game): ClearingId[] => mapOf(g).clearings.map((c) => c.id);
/** Where this seat's pieces can be: the map, and a clearing of its own (Law 12.2.2). */
export function clearingsFor(g: Game, seat: Seat): ClearingId[] {
  const own = factionOf(g, seat).ownClearing;
  return own ? [...clearingsOf(g), own.id] : clearingsOf(g);
}
/** Whose clearing this is, if it isn't on the map (Law 12.2.2). */
const ownerOf = (g: Game, clearing: ClearingId): Seat | undefined =>
  [...g.s.seats.keys()].find((seat) => factionOf(g, seat).ownClearing?.id === clearing);
const isOnMap = (g: Game, clearing: ClearingId) => mapOf(g).clearings.some((c) => c.id === clearing);

export function at(g: Game, clearing: ClearingId): ClearingState {
  const c = g.s.board[clearing];
  if (!c) throw new Error(`no clearing ${clearing}`);
  return c;
}

/** What is printed on the map or its suit marker, which also names the clearing. Rules ask `suitsOf`, unless the Law says "printed". */
export const printedSuit = (g: Game, clearing: ClearingId): Suit => getClearing(mapOf(g), clearing).suit;
/** What a clearing counts as now (Law 16.2.1.1). Nothing if it is beside the map (12.2.2). */
export function suitsOf(g: Game, clearing: ClearingId): ClearingSuit[] {
  if (!isOnMap(g, clearing)) return [];
  const { suit: printed, adds = [] } = getClearing(mapOf(g), clearing);
  for (const seat of g.s.seats.keys()) {
    const suits = factionOf(g, seat).hooks?.suitsHere?.(g, { seat, card: null }, clearing, printed);
    if (suits) return [...new Set([...suits, ...adds])];
  }
  return [...new Set([printed, ...adds])];
}

/** What a player calls a clearing: "Mouse 5", as on the board. */
export function placeName(g: Game, clearing: ClearingId): string {
  const owner = ownerOf(g, clearing);
  if (owner !== undefined) return factionOf(g, owner).ownClearing?.name ?? clearing;
  const suit = isOnMap(g, clearing) ? printedSuit(g, clearing) : 'clearing';
  return `${suit.charAt(0).toUpperCase()}${suit.slice(1)} ${clearing.replace(/^c/, '')}`;
}

/**
 * Along paths, and for a seat that treats rivers as paths along those too (Law 11.2.2, 11.2.7.2). A faction's own
 * clearing is only next to others for itself, since nobody else can enter it (12.2.2).
 */
export function adjacentTo(g: Game, clearing: ClearingId, who?: Seat): ClearingId[] {
  const { paths, rivers } = mapOf(g);
  const own = who === undefined ? undefined : factionOf(g, who).ownClearing;
  if (own && who !== undefined && clearing === own.id) return own.nextTo(g, who);
  const next = linkedTo(paths, clearing);
  if (who !== undefined && isLeaping(g, who)) next.push(...sameSuit(g, clearing));
  if (who !== undefined) next.push(...linkedByCrafters(g, who, clearing));
  if (who !== undefined && isAutomaton(g, who)) next.push(...throughClosed(g, clearing));
  if (own && who !== undefined && own.nextTo(g, who).includes(clearing)) next.push(own.id);
  if (who === undefined || !hasRivers(g, who)) return [...new Set(next)];
  return [...new Set([...next, ...linkedTo(rivers, clearing)])];
}
/** `adjacentTo` for a move, which also goes between Foxburrow and the other fox clearings. */
export function stepsFrom(g: Game, clearing: ClearingId, who: Seat): ClearingId[] {
  const links = (mapOf(g).landmarks ?? []).flatMap(({ id, at }): ClearingId[] => {
    const { linksSuit: suit } = getLandmark(id);
    if (!suit || !isOnMap(g, clearing)) return [];
    if (at === clearing) return clearingsOf(g).filter((to) => to !== at && suitsOf(g, to).includes(suit));
    return suitsOf(g, clearing).includes(suit) ? [at] : [];
  });
  return [...new Set([...adjacentTo(g, clearing, who), ...links])];
}
const linkedTo = (links: [ClearingId, ClearingId][], clearing: ClearingId): ClearingId[] =>
  links.flatMap(([a, b]) => (a === clearing ? [b] : b === clearing ? [a] : []));
/** The frame that asks for a move to any clearing of the same suit, ignoring rule and paths. */
export const LEAP = 'leap';
const isLeaping = (g: Game, who: Seat): boolean => {
  const f = g.s.stack.at(-1);
  return f?.kind === LEAP && f.step === 'ask' && (f.data as { seat: Seat }).seat === who;
};
export const sameSuit = (g: Game, clearing: ClearingId): ClearingId[] => {
  const suits = suitsOf(g, clearing);
  return clearingsOf(g).filter((at) => at !== clearing && suitsOf(g, at).some((x) => suits.includes(x)));
};
/** By a crafted card, Tunnels. */
function linkedByCrafters(g: Game, who: Seat, clearing: ClearingId): ClearingId[] {
  if (!some(g, who, (h) => h.linksCrafters)) return [];
  const linked = factionOf(g, who)
    .crafters(g, who)
    .flatMap((x) => x.at ?? []);
  return linked.includes(clearing) ? linked.filter((at) => at !== clearing) : [];
}
/** Rootbotics 12.2.1: bots walk along closed paths. Those of the Marsh are flooded instead. */
const throughClosed = (g: Game, clearing: ClearingId): ClearingId[] => {
  const { closed = [], bends } = mapOf(g);
  return bends ? [] : linkedTo(closed, clearing);
};
/** Whether rivers are paths for this seat now. */
export const hasRivers = (g: Game, who: Seat): boolean =>
  allSources(g).some(({ hooks, self }) => hooks.makesRiversPaths?.(g, self, who));
/** Clearings at the other end of a river from here. */
export const acrossRivers = (g: Game, clearing: ClearingId): ClearingId[] =>
  linkedTo(mapOf(g).rivers, clearing);
/** Clearings with a river. */
export const riverside = (g: Game): ClearingId[] => {
  const touched = new Set(mapOf(g).rivers.flat());
  return clearingsOf(g).filter((at) => touched.has(at));
};

/** Corner clearings, where most factions start. */
export const cornersOf = (g: Game): ClearingId[] => mapOf(g).opposites.flat();
export function oppositeOf(g: Game, corner: ClearingId): ClearingId | null {
  for (const [a, b] of mapOf(g).opposites) {
    if (a === corner) return b;
    if (b === corner) return a;
  }
  return null;
}

/** Where factions start and land that need the map edge (Law 15.3.3, 15.4.1). */
export const edgeOf = (g: Game): ClearingId[] => {
  const { inner } = mapOf(g);
  return clearingsOf(g).filter((at) => !inner.includes(at));
};
export const forestTokens = (g: Game, forest: ForestId): { seat: Seat; name: string }[] =>
  g.s.forests?.[forest] ?? [];

/** Law 2.4.1: a forest and the clearings that touch it. */
export const forestsAt = (g: Game, clearing: ClearingId): ForestId[] =>
  mapOf(g)
    .forests.filter((f) => f.clearings.includes(clearing))
    .map((f) => f.id);
export function clearingsAround(g: Game, forest: ForestId): ClearingId[] {
  return mapOf(g).forests.find((f) => f.id === forest)?.clearings ?? [];
}
export const adjacentForests = (g: Game, forest: ForestId): ForestId[] => nextTo(mapOf(g), forest);

/** Warriors in a forest (Law 18.2.4). */
export const campedAt = (g: Game, forest: ForestId, seat: Seat): number => g.s.camps?.[forest]?.[seat] ?? 0;
/** Where a warrior with a name of its own is, or null if it isn't on the map. */
export const championAt = (g: Game, seat: Seat, name: string): Location | null =>
  championsOf(seatOf(g, seat), factionOf(g, seat))[name] ?? null;
/** Every place next to this one where a seat's warriors could go, whoever rules (Law 4.2, 18.2.4). */
export function waysOut(g: Game, from: Location, seat: Seat): Location[] {
  const isHere = from.at === 'clearing';
  const next = isHere ? stepsFrom(g, from.clearing, seat) : clearingsAround(g, from.forest);
  const clearings = next.filter((at) => !isScorched(g, at));
  const forests = isHere ? forestsAt(g, from.clearing) : adjacentForests(g, from.forest);
  return [
    ...clearings.map((clearing): Location => ({ at: 'clearing', clearing })),
    ...(factionOf(g, seat).roams ? forests.map((forest): Location => ({ at: 'forest', forest })) : []),
  ];
}
export function warriorsAt(g: Game, clearing: ClearingId, seat: Seat): number {
  return at(g, clearing).warriors[seat] ?? 0;
}
/** The warriors with names of their own that are here (Law 14.2.2). `warriorsAt` counts them too. */
export const championsAt = (g: Game, clearing: ClearingId, seat: Seat): string[] =>
  Object.entries(championsOf(seatOf(g, seat), factionOf(g, seat)))
    .filter(([, l]) => l.at === 'clearing' && l.clearing === clearing)
    .map(([name]) => name);
/** Warriors without a name. */
export const followersAt = (g: Game, clearing: ClearingId, seat: Seat): number =>
  warriorsAt(g, clearing, seat) - championsAt(g, clearing, seat).length;
export function buildingsAt(g: Game, clearing: ClearingId, seat: Seat, name?: string): number {
  return countOf(at(g, clearing).buildings, seat, name);
}
export function tokensAt(g: Game, clearing: ClearingId, seat: Seat, name?: string): number {
  return countOf(at(g, clearing).tokens, seat, name);
}
const countOf = (list: { seat: Seat; name: string }[], seat: Seat, name?: string) =>
  list.filter((p) => p.seat === seat && (name === undefined || p.name === name)).length;

export const pawnAt = (g: Game, seat: Seat): Location | null => g.s.pawns[seat] ?? null;
export function hasPawnAt(g: Game, clearing: ClearingId, seat: Seat): boolean {
  const pawn = pawnAt(g, seat);
  return pawn?.at === 'clearing' && pawn.clearing === clearing;
}

/**
 * A seat's pieces in a clearing, warriors first. A pawn isn't included, since it can't be removed. One with a name of
 * its own is a group by itself, which not everything can remove (Law 14.2.2): see `removableAt`.
 */
export function piecesAt(g: Game, clearing: ClearingId, seat: Seat): PieceGroup[] {
  const { buildings, tokens } = at(g, clearing);
  const count = followersAt(g, clearing, seat);
  const groups: PieceGroup[] = [
    ...(count > 0 ? [{ seat, kind: 'warrior' as const, name: 'warrior', count }] : []),
    ...championsAt(g, clearing, seat).map((name) => ({ seat, kind: 'warrior' as const, name, count: 1 })),
  ];
  const add = (kind: 'building' | 'token', list: { seat: Seat; name: string }[]) => {
    for (const name of new Set(list.filter((p) => p.seat === seat).map((p) => p.name))) {
      groups.push({ seat, kind, name, count: countOf(list, seat, name) });
    }
  };
  add('building', buildings);
  add('token', tokens);
  return groups;
}

/** What an effect outside of battle can remove (Law 14.2.2). */
export const removableAt = (g: Game, clearing: ClearingId, seat: Seat): PieceGroup[] =>
  factionOf(g, seat).champions?.staysPut
    ? replaceableAt(g, clearing, seat)
    : isSheltered(g, clearing, seat)
      ? []
      : piecesAt(g, clearing, seat);
/** What can be replaced (Law 21.23), which no warrior with a name of its own can (14.2.2, 18.2.5). */
export const replaceableAt = (g: Game, clearing: ClearingId, seat: Seat): PieceGroup[] =>
  isSheltered(g, clearing, seat)
    ? []
    : piecesAt(g, clearing, seat).filter((p) => !factionOf(g, seat).champions?.names.includes(p.name));
/** By the Stoic Protector. Only enemies ask, since a player may always remove their own. */
export const isSheltered = (g: Game, clearing: ClearingId, seat: Seat): boolean =>
  allSources(g).some(({ hooks, self }) => hooks.shelters?.(g, self, seat, clearing));
/** Whether anyone could battle this seat here, if they were enemies. */
export const isBattleable = (g: Game, clearing: ClearingId, seat: Seat): boolean =>
  isPresent(g, clearing, seat) &&
  !allSources(g).some(({ hooks, self }) => hooks.forbidsBattle?.(g, self, seat, clearing));
/** Whether a seat has any faction piece here, its pawn included (Law 21.10). */
export const isPresent = (g: Game, clearing: ClearingId, seat: Seat): boolean =>
  piecesAt(g, clearing, seat).length > 0 || hasPawnAt(g, clearing, seat);

/** Where a building or token is, with one entry per piece. */
export const placesOf = (g: Game, seat: Seat, name: string): ClearingId[] =>
  clearingsOf(g).flatMap((c) => {
    const { buildings, tokens } = at(g, c);
    return Array.from({ length: countOf([...buildings, ...tokens], seat, name) }, () => c);
  });

export const inSupply = (g: Game, seat: Seat, name: string): number => seatOf(g, seat).supply[name] ?? 0;

/** The Crafted Items box, from which others can take (Law 9.5.4, 14.2.5). */
export const craftedItems = (g: Game, seat: Seat): HeldItem[] =>
  factionOf(g, seat).keepsItems ? [] : seatOf(g, seat).items;

/** Law 2.2.3. */
export function openSlots(g: Game, clearing: ClearingId): number {
  if (!isOnMap(g, clearing)) return 0;
  const { buildings, ruin } = at(g, clearing);
  const covered = g.s.seats.reduce(
    (n, x, seat) =>
      n + (g.rules.factions[x.faction]?.hooks?.coversSlots?.(g, { seat, card: null }, clearing) ?? 0),
    0,
  );
  return getClearing(mapOf(g), clearing).slots - buildings.length - (ruin ? 1 : 0) - covered;
}

/** Law 21.8: everyone but yourself and your partner in a coalition. A hireling stands with its controller (22.3.2). */
export function isEnemy(g: Game, one: Seat, other: Seat): boolean {
  const [a, b] = [sideOf(g.s, one), sideOf(g.s, other)];
  return a !== b && partnerOf(g, a) !== b && partnerOf(g, b) !== a;
}
const partnerOf = (g: Game, seat: Seat): Seat | null => {
  const { victory } = seatOf(g, seat);
  return victory.type === 'coalition' ? victory.with : null;
};
/** Everybody whose pieces are enemies, hirelings too. */
export const enemiesOf = (g: Game, seat: Seat): Seat[] =>
  partiesOf(g).filter((other) => isEnemy(g, seat, other));
export const enemyPlayersOf = (g: Game, seat: Seat): Seat[] =>
  [...g.s.seats.keys()].filter((other) => isEnemy(g, seat, other));

/** Whether `who` treats this seat's warriors as their own now (Law 11.2.7.3). */
export const isHiredBy = (g: Game, seat: Seat, who: Seat): boolean =>
  some(g, seat, (h, self) => h.fightsFor?.(g, self, who));
/** Whose warriors this seat may treat as its own against `opponent`, where there are some. */
export const hiredAt = (g: Game, seat: Seat, clearing: ClearingId, opponent: Seat): Seat | null =>
  [...g.s.seats.keys()].find(
    (x) => x !== seat && x !== opponent && warriorsAt(g, clearing, x) > 0 && isHiredBy(g, x, seat),
  ) ?? null;

/** Law 2.5: strictly the most warriors and buildings. A tie means nobody rules, except by Law 7.2.2. `more` asks what if. */
export function rulerOf(g: Game, clearing: ClearingId, more?: { seat: Seat; count: number }): Seat | null {
  return more
    ? findRuler(g, clearing, more)
    : remembered(g, `ruler ${clearing}`, () => findRuler(g, clearing));
}
function findRuler(g: Game, clearing: ClearingId, more?: { seat: Seat; count: number }): Seat | null {
  const owner = ownerOf(g, clearing);
  if (owner !== undefined) return owner; // 12.2.2
  const { treated } = g.s.turn;
  if (treated?.at === clearing) return treated.seat;
  for (const seat of g.s.seats.keys()) {
    if (some(g, seat, (h, self) => h.alwaysRules?.(g, self, clearing))) return seat; // 10.2.4
  }
  // Hired warriors count for whoever hired them, and for nobody else (11.2.7.3).
  const warriors = new Map<Seat, number>();
  const add = (side: Seat, n: number) => n > 0 && warriors.set(side, (warriors.get(side) ?? 0) + n);
  for (const seat of g.s.seats.keys()) {
    const count = warriorsAt(g, clearing, seat);
    const hirers = count > 0 ? [...g.s.seats.keys()].filter((x) => isHiredBy(g, seat, x)) : [];
    for (const side of hirers.length > 0 ? hirers : [seat]) add(side, count);
  }
  // 22.3.1: those of a hireling count for its controller, or else for itself.
  const hirelings = hirelingSeats(g.s);
  for (const h of hirelings) add(sideOf(g.s, h), warriorsAt(g, clearing, h) + buildingsAt(g, clearing, h));
  const gaining = more && sideOf(g.s, more.seat);
  let most = 0;
  let tied: Seat[] = [];
  for (const seat of partiesOf(g)) {
    if (sideOf(g.s, seat) !== seat) continue;
    const extra = more && gaining === seat ? more.count : 0;
    const each = first(g, seat, (h) => h.tokensRule) ?? 0;
    const tokens = each > 0 ? each * tokensAt(g, clearing, seat) : 0;
    const n =
      (warriors.get(seat) ?? 0) +
      (hirelings.includes(seat) ? 0 : buildingsAt(g, clearing, seat)) +
      tokens +
      extra;
    if (n === 0 || n < most) continue;
    tied = n === most ? [...tied, seat] : [seat];
    most = n;
  }
  const [only] = tied;
  if (only === undefined) return null;
  if (tied.length === 1) return only;
  return tied.find((seat) => some(g, seat, (h, self) => h.winsRuleTies?.(g, self, clearing))) ?? null;
}
/** A hireling rules where its controller does, and the other way round. */
export const doesRule = (g: Game, seat: Seat, clearing: ClearingId): boolean =>
  rulerOf(g, clearing) === sideOf(g.s, seat);
export const ruledBy = (g: Game, seat: Seat): ClearingId[] =>
  clearingsFor(g, seat).filter((c) => doesRule(g, seat, c));

/** Law 26.6.2: nothing can be placed in or moved into this clearing any more. */
export const isScorched = (g: Game, clearing: ClearingId): boolean => !!g.s.scorched?.includes(clearing);
export const SCORCHED: Forbidder = { name: 'The torch of the Scoundrel', lawRef: '26.6.2' };
export const movesWithoutRule = (g: Game, seat: Seat): boolean =>
  some(g, seat, (h, self) => h.movesWithoutRule?.(g, self));
/** Whether this move needs no rule. */
export const ignoresRule = (g: Game, seat: Seat, from: ClearingId, to: ClearingId): boolean =>
  movesWithoutRule(g, seat) || some(g, seat, (h, self) => h.ignoresRule?.(g, self, from, to));
/** Law 4.2.1: you must rule where you leave, where you arrive, or both. */
export function mayMove(g: Game, seat: Seat, from: ClearingId, to: ClearingId): boolean {
  if (!stepsFrom(g, from, seat).includes(to) || isScorched(g, to) || whatForbidsLeaving(g, seat, from))
    return false;
  return (
    (linkedTo(mapOf(g).rivers, from).includes(to) && some(g, seat, (h) => h.swims)) ||
    ignoresRule(g, seat, from, to) ||
    isLeaping(g, seat) ||
    doesRule(g, seat, from) ||
    doesRule(g, seat, to)
  );
}

/** Whether one more of these can be placed here (Law 2.2.3, 6.2.2). The supply isn't checked. */
export function canPlace(g: Game, seat: Seat, name: string, clearing: ClearingId): boolean {
  if (pieceKind(g, seat, name) === 'building' && openSlots(g, clearing) <= 0) return false;
  return whatForbidsPlacing(g, seat, clearing) === null;
}
export function whatForbidsPlacing(g: Game, seat: Seat, clearing: ClearingId): Forbidder | null {
  if (isScorched(g, clearing)) return SCORCHED;
  const owner = ownerOf(g, clearing);
  if (owner !== undefined && owner !== seat) return { name: placeName(g, clearing), lawRef: '12.2.2' };
  // The pieces of a hireling are placed by its controller.
  for (const other of partiesOf(g)) {
    const what =
      !isWith(g, other, seat) &&
      first(g, other, (h, self) => h.forbidsPlacing?.(g, self, seat, clearing) ?? undefined);
    if (what) return what;
  }
  return whatForbidsChanges(g, seat, clearing);
}
/** Whoever controls a hireling, if anyone does. */
export const controllerIn = (g: Game, seat: Seat): Seat | null => controllerOf(g.s, seat);
/** Whether two seats are the same player, or their hirelings. */
export const isWith = (g: Game, a: Seat, b: Seat) => sideOf(g.s, a) === sideOf(g.s, b);
/** Law 17.2.3: what stops a seat from activating, placing, taking, removing or flipping pieces here, except in battle. */
export function whatForbidsChanges(g: Game, seat: Seat, clearing: ClearingId): Forbidder | null {
  if (g.s.stack.some((f) => f.kind === 'battle')) return null;
  return (
    allSources(g)
      .map(({ hooks, self }) =>
        isWith(g, self.seat, seat) ? null : hooks.forbidsChanges?.(g, self, seat, clearing),
      )
      .find((x) => x) ?? null
  );
}
export const mayChange = (g: Game, seat: Seat, clearing: ClearingId): boolean =>
  whatForbidsChanges(g, seat, clearing) === null;
/** Law 13.7.2. */
export const whatForbidsLeaving = (g: Game, seat: Seat, clearing: ClearingId): Forbidder | null =>
  allSources(g)
    .map(({ hooks, self }) =>
      isWith(g, self.seat, seat) ? null : hooks.forbidsLeaving?.(g, self, seat, clearing),
    )
    .find((x) => x) ?? null;
export function pieceKind(g: Game, seat: Seat, name: string) {
  const piece = factionOf(g, seat).pieces[name];
  if (!piece || piece.kind === 'pawn') throw new Error(`seat ${seat} can't place a ${name}`);
  return piece.kind;
}

/** Law 2.1.1: birds stand in for any suit, never the reverse (2.1.1.2). For cards that are neither spent nor revealed. */
export function isOfSuit(card: CardId, suit: CardSuit): boolean {
  const own = getCard(card).suit;
  return own === 'bird' || own === suit;
}
export const isOfClearing = (g: Game, card: CardId, clearing: ClearingId): boolean =>
  suitsOf(g, clearing).some((suit) => isOfSuit(card, suit));

type Helper = { card: CardId; suit: CardSuit; per: 'turn' | 'card' };
/** Cards that let a seat spend or reveal a card of one suit as any other, birds too, as long as they can be used. */
export const helpersOf = (g: Game, seat: Seat): Helper[] =>
  sourcesOf(g, seat).flatMap(({ hooks: { wild }, self: { card } }) =>
    wild && card && !g.s.turn.used.includes(card) ? [{ ...wild, card }] : [],
  );
export const wildBy = (g: Game, seat: Seat, suit: CardSuit): Helper | null =>
  helpersOf(g, seat).find((x) => x.suit === suit) ?? null;
export const whyOne = (suit: CardSuit) => `Only one ${suit} card can count as another suit.`;
/** Whether whoever holds this card could spend or reveal it as something else. */
export function isWild(g: Game, card: CardId): boolean {
  const { suit } = getCard(card);
  return g.s.seats.some(
    ({ piles }, seat) =>
      wildBy(g, seat, suit) !== null &&
      (g.s.hands[seat]?.includes(card) || Object.values(piles).some((cards) => cards.includes(card))),
  );
}
/** Whether its holder can spend or reveal a card for a suit. Then do it with `spend` or `reveal`. */
export const matchesSuit = (g: Game, card: CardId, suit: CardSuit): boolean =>
  isOfSuit(card, suit) || isWild(g, card);
export const matchesClearing = (g: Game, card: CardId, clearing: ClearingId): boolean =>
  isOfClearing(g, card, clearing) || (isOnMap(g, clearing) && isWild(g, card));

export const handOf = (g: Game, seat: Seat): CardId[] => g.s.hands[seat] ?? [];
