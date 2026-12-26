import { getClearing } from '../content/index.ts';
import { mapFor } from '../content/terrain.ts';
import { championsOf } from './champions.ts';
import type { GameEvent } from './events.ts';
import { moduleOf, seatState } from './hirelings.ts';
import type { Rules } from './module.ts';
import { seatFor, UNDRAFTED } from './seats.ts';
import type {
  CardId,
  ClearingId,
  FactionId,
  GameState,
  ItemPiece,
  ItemZone,
  Location,
  Seat,
  Terrain,
  Zone,
} from './types.ts';

/** Apply one event, in place. The only code that changes material state. */
export function evolve(rules: Rules, s: GameState, e: GameEvent): void {
  switch (e.type) {
    case 'turnStarted':
      s.turn = { seat: e.seat, number: e.number, phase: 'birdsong', activated: [], used: [] };
      return;
    case 'phaseStarted':
      s.turn.phase = e.phase;
      return;
    case 'cardMoved':
      take(cardsIn(s, e.from), e.card, e.from.zone);
      if (e.to.zone === 'pond' && e.to.bottom) cardsIn(s, e.to).unshift(e.card);
      else cardsIn(s, e.to).push(e.card);
      return;
    case 'deckShuffled':
      s.deck = [...e.order];
      if (e.keepsDiscard) return;
      s.discard = [];
      if (s.pond) s.pond = []; // 16.2.3.2
      return;
    case 'pondOpened':
      s.pond = [...e.cards];
      return;
    case 'pileFilled':
      cardsIn(s, { zone: 'pile', seat: e.seat, pile: e.pile }).push(...e.cards);
      return;
    case 'pileShuffled': {
      const cards = cardsIn(s, { zone: 'pile', seat: e.seat, pile: e.pile });
      cards.splice(0, cards.length, ...e.order);
      return;
    }
    case 'ruleTreated': {
      const { seat, at, menu, step } = e;
      s.turn.treated = { seat, at, menu, step };
      return;
    }
    case 'startingClearing': {
      const st = seatState(s, e.seat);
      st.home = e.at;
      if (e.isHomeland) st.homelands = [...(st.homelands ?? []), e.at];
      return;
    }
    case 'draftDealt':
      s.draft = [...e.cards];
      return;
    case 'factionDrafted':
      sitDown(rules, s, e.seat, e.faction);
      return;
    case 'piecesPlaced':
      addToSupply(s, e.seat, e.name, -e.count);
      addPieces(s, e.at, e, e.count);
      if (e.kind === 'building') fillTreetop(s, e.at);
      trackChampion(rules, s, e, { at: 'clearing', clearing: e.at });
      return;
    case 'forestsFilled':
      for (const { name, forest } of e.tokens) {
        addToSupply(s, e.seat, name, -1);
        addTokens(s, { at: 'forest', forest }, e.seat, name, 1);
      }
      return;
    case 'warriorsCamped': {
      const forest = { at: 'forest', forest: e.forest } as const;
      addToSupply(s, e.seat, e.name, -e.count);
      addWarriors(s, forest, e.seat, e.count);
      trackChampion(rules, s, e, e.count > 0 ? forest : null);
      return;
    }
    case 'tokenTurned':
      addTokens(s, e.at, e.seat, e.from, -1);
      addToSupply(s, e.seat, e.from, 1);
      addToSupply(s, e.seat, e.to, -1);
      addTokens(s, e.at, e.seat, e.to, 1);
      return;
    case 'piecesMoved':
      movePieces(s, e);
      noteArrivals(s, e);
      for (const p of e.pieces) if (p.kind === 'warrior') trackChampion(rules, s, p, e.to);
      return;
    case 'piecesRemoved':
      for (const p of e.pieces) {
        addPieces(s, p.at, p, -p.count);
        trackChampion(rules, s, p, null);
        const isGone = moduleOf(rules, seatState(s, p.seat)).pieces[p.name]?.leavesForGood;
        if (!isGone) addToSupply(s, p.seat, p.name, p.count);
      }
      emptyTreetop(s, e.fromTreetop !== undefined);
      return;
    case 'pawnPlaced':
      s.pawns[e.seat] = e.at;
      return;
    case 'warriorsBoxed': {
      const st = seatState(s, e.seat);
      if (st.boxed + e.count < 0) throw new Error(`seat ${e.seat} has no such warriors on its board`);
      addToSupply(s, e.seat, 'warrior', -e.count);
      st.boxed += e.count;
      return;
    }
    case 'warriorsKept': {
      const move = (box: string | null, count: number) => {
        if (box === null) return addToSupply(s, e.owner, 'warrior', count);
        const st = seatState(s, e.seat);
        // A crafted card can hold warriors on any board.
        if (count > 0) {
          st.boxes ??= {};
          st.boxes[box] ??= {};
        }
        const kept = st.boxes?.[box];
        if (!kept) throw new Error(`seat ${e.seat} has no box ${box}`);
        const left = (kept[e.owner] ?? 0) + count;
        if (left < 0) throw new Error(`there are no such warriors in ${box}`);
        if (left === 0) delete kept[e.owner];
        else kept[e.owner] = left;
      };
      move(e.from, -e.count);
      move(e.to, e.count);
      return;
    }
    case 'itemMoved':
      takeItem(s, e.from, e.item);
      putItem(s, e.to, e.item);
      return;
    case 'itemsChanged':
      for (const id of e.ids) {
        const item = seatState(s, e.seat).items.find((i) => i.id === id);
        if (!item) throw new Error(`seat ${e.seat} has no ${id}`);
        if (e.exhausted !== undefined) item.exhausted = e.exhausted;
        if (e.damaged !== undefined) item.damaged = e.damaged;
      }
      return;
    case 'ruinsFilled':
      for (const [at, items] of Object.entries(e.items)) clearing(s, at).ruin = { items: [...items] };
      return;
    case 'ruinSeen': {
      const { ruin } = clearing(s, e.at);
      if (ruin) ruin.seenBy = [...new Set([...(ruin.seenBy ?? []), e.seat])];
      return;
    }
    case 'ruinRemoved':
      clearing(s, e.at).ruin = null;
      return;
    case 'clearingScorched': {
      const st = seatState(s, e.seat);
      st.items = st.items.filter((i) => i.id !== e.item);
      s.scorched = [...(s.scorched ?? []), e.at];
      return;
    }
    case 'ferryMoved':
      s.terrain = { ...(s.terrain ?? { suits: {} }), ferry: e.to };
      s.turn.used.push(e.key);
      return;
    case 'pathOpened': {
      const before = terrain(s);
      s.terrain = { ...before, opened: [...(before.opened ?? []), e.path] };
      s.turn.used.push(e.key);
      return;
    }
    case 'landmarksDealt':
      if (!e.dealt.includes('ferry') && !e.dealt.includes('tower')) return;
      s.terrain = {
        ...(s.terrain ?? { suits: {} }),
        ...(e.dealt.includes('ferry') && { ferry: null }),
        ...(e.dealt.includes('tower') && { tower: null }),
      };
      return;
    case 'landmarkPlaced': {
      const { landmark: id, at } = e;
      const before = s.terrain ?? { suits: {} };
      s.terrain =
        id === 'ferry' || id === 'tower'
          ? { ...before, [id]: at }
          : { ...before, landmarks: [...(before.landmarks ?? []), { id, at }] };
      return;
    }
    case 'marketStocked':
      for (const card of e.cards) take(s.deck, card, 'deck');
      s.market = e.cards.map((card) => ({ card, by: null }));
      return;
    case 'marketSwapped': {
      const hand = cardsIn(s, { zone: 'hand', seat: e.seat });
      if (s.market?.[e.slot]?.card !== e.takes) throw new Error(`${e.takes} is not at the Black Market`);
      take(hand, e.gives, 'hand');
      hand.push(e.takes);
      s.market[e.slot] = { card: e.gives, by: e.seat };
      return;
    }
    case 'warriorsReturned':
      s.turn.used.push(returnKey(e.seat, e.removal));
      return;
    case 'craftersActivated':
      s.turn.activated.push(...e.ids);
      return;
    case 'abilityUsed':
      s.turn.used.push(e.key);
      return;
    case 'scored':
      seatState(s, e.seat).score += e.points;
      return;
    case 'victoryChanged':
      seatState(s, e.seat).victory = e.victory;
      return;
    case 'gameWon':
      s.winners = [...e.winners];
      return;
    case 'faction': {
      const st = seatState(s, e.seat);
      moduleOf(rules, st).evolve(st.own, e.event);
      return;
    }
    case 'hirelingEarned': {
      const { markers, earned } = s.hiring ?? { markers: [], earned: {} };
      s.hiring = {
        markers: markers.filter((x) => x !== e.space),
        earned: { ...earned, [e.seat]: (earned[e.seat] ?? 0) + 1 },
      };
      return;
    }
    case 'hirelingHired': {
      const h = hirelingAt(s, e.hireling);
      h.controller = e.seat;
      h.left = e.count;
      h.since = s.turn.number;
      if (e.from === null && s.hiring)
        s.hiring.earned = { ...s.hiring.earned, [e.seat]: (s.hiring.earned[e.seat] ?? 0) - 1 };
      return;
    }
    case 'hirelingTired':
      hirelingAt(s, e.hireling).left -= 1;
      return;
    case 'handShown':
    case 'named':
    case 'ruinKept':
    case 'cardCrafted':
    case 'battleStarted':
    case 'battleJoined':
    case 'battleEnded':
    case 'ambushPlayed':
    case 'ambushDeclined':
    case 'diceRolled':
    case 'hitsCounted':
      return;
    default:
      e satisfies never;
  }
}

function hirelingAt(s: GameState, seat: Seat) {
  const h = s.hirelings?.[seat - s.seats.length];
  if (!h) throw new Error(`no hireling at ${seat}`);
  return h;
}
function noteArrivals(s: GameState, { to, pieces }: Extract<GameEvent, { type: 'piecesMoved' }>) {
  if (!s.hirelings || to.at !== 'clearing') return;
  const here = pieces.map((p) => `${p.seat}:${to.clearing}`);
  s.turn.arrived = [...new Set([...(s.turn.arrived ?? []), ...here])];
}
/** Law 14.2.2. */
function trackChampion(
  rules: Rules,
  s: GameState,
  { seat, name }: { seat: Seat; name?: string },
  at: Location | null,
) {
  const st = seatState(s, seat);
  const module = moduleOf(rules, st);
  if (name === undefined || !module.champions?.names.includes(name)) return;
  const { [name]: _, ...others } = championsOf(st, module);
  st.champions = at ? { ...others, [name]: at } : others;
  delete st.champion;
}
function clearing(s: GameState, at: ClearingId) {
  const c = s.board[at];
  if (!c) throw new Error(`no clearing ${at}`);
  return c;
}

function cardsIn(s: GameState, z: Zone): CardId[] {
  switch (z.zone) {
    case 'deck':
      return s.deck;
    case 'discard':
      return s.discard;
    case 'pond':
      if (!s.pond) throw new Error('there is no pond');
      return s.pond;
    case 'available':
      return s.available;
    case 'hand': {
      const hand = s.hands[z.seat];
      if (!hand) throw new Error(`no hand for seat ${z.seat}`);
      return hand;
    }
    case 'play':
      return seatState(s, z.seat).play;
    case 'pile': {
      const pile = seatState(s, z.seat).piles[z.pile];
      if (!pile) throw new Error(`seat ${z.seat} has no pile ${z.pile}`);
      return pile;
    }
  }
}

function take(cards: CardId[], card: CardId, where: string) {
  const i = cards.lastIndexOf(card);
  if (i < 0) throw new Error(`${card} is not in ${where}`);
  cards.splice(i, 1);
}

function addToSupply(s: GameState, seat: Seat, name: string, delta: number) {
  const { supply } = seatState(s, seat);
  const count = supply[name];
  if (count === undefined) throw new Error(`seat ${seat} has no pieces called ${name}`);
  if (count + delta < 0) throw new Error('supply is empty');
  supply[name] = count + delta;
}

function addPieces(
  s: GameState,
  at: ClearingId,
  p: { seat: Seat; kind: string; name: string },
  delta: number,
) {
  if (p.kind === 'warrior') return addWarriors(s, { at: 'clearing', clearing: at }, p.seat, delta);
  const c = clearing(s, at);
  addTo(p.kind === 'building' ? c.buildings : c.tokens, p.seat, p.name, delta);
}
function addTokens(s: GameState, at: Location, seat: Seat, name: string, delta: number) {
  if (at.at === 'clearing') return addTo(clearing(s, at.clearing).tokens, seat, name, delta);
  s.forests ??= {};
  s.forests[at.forest] ??= [];
  addTo(s.forests[at.forest] as { seat: Seat; name: string }[], seat, name, delta);
}
function addTo(list: { seat: Seat; name: string }[], seat: Seat, name: string, delta: number) {
  for (let i = 0; i < delta; i++) list.push({ seat, name });
  for (let i = 0; i < -delta; i++) {
    const found = list.findLastIndex((x) => x.seat === seat && x.name === name);
    if (found < 0) throw new Error(`there is no such ${name}`);
    list.splice(found, 1);
  }
}

function addWarriors(s: GameState, at: Location, seat: Seat, delta: number) {
  const warriors = warriorsIn(s, at);
  const count = (warriors[seat] ?? 0) + delta;
  if (count < 0) throw new Error(`seat ${seat} has no such warriors there`);
  if (count === 0) delete warriors[seat];
  else warriors[seat] = count;
}

function movePieces(s: GameState, { from, to, pieces }: Extract<GameEvent, { type: 'piecesMoved' }>) {
  for (const p of pieces) {
    if (p.kind === 'pawn') s.pawns[p.seat] = to;
    else if (p.kind === 'token') {
      addTokens(s, from, p.seat, p.name ?? '', -p.count);
      addTokens(s, to, p.seat, p.name ?? '', p.count);
    } else {
      addWarriors(s, from, p.seat, -p.count);
      addWarriors(s, to, p.seat, p.count);
    }
  }
}
function warriorsIn(s: GameState, l: Location): Record<Seat, number> {
  if (l.at === 'clearing') return clearing(s, l.clearing).warriors;
  s.camps ??= {};
  s.camps[l.forest] ??= {};
  return s.camps[l.forest] as Record<Seat, number>;
}

function ruinItems(s: GameState, at: ClearingId): ItemPiece[] {
  const { ruin } = clearing(s, at);
  if (!ruin) throw new Error(`no ruin in ${at}`);
  return ruin.items;
}
function takeItem(s: GameState, z: ItemZone, { id }: ItemPiece) {
  if (z.zone === 'box') return;
  const list =
    z.zone === 'supply' ? s.items : z.zone === 'seat' ? seatState(s, z.seat).items : ruinItems(s, z.clearing);
  const i = list.findIndex((x) => x.id === id);
  if (i < 0) throw new Error(`${id} is not in ${z.zone}`);
  list.splice(i, 1);
}
function putItem(s: GameState, z: ItemZone, { id, item }: ItemPiece) {
  if (z.zone === 'supply') s.items.push({ id, item });
  else if (z.zone === 'ruin') ruinItems(s, z.clearing).push({ id, item });
  else if (z.zone === 'seat') seatState(s, z.seat).items.push({ id, item, exhausted: false, damaged: false });
}

/** Marks that a seat's warriors of a removal were brought back this turn. */
export const returnKey = (seat: Seat, removal: number) => `returned:${seat}:${removal}`;

const treetopOf = (s: GameState) => s.terrain?.landmarks?.find((x) => x.id === 'treetop')?.at;
/** Our ruling: buildings use the slot of the Elder Treetop last, since nobody gains from being in it. */
function fillTreetop(s: GameState, at: ClearingId) {
  if (s.treetop || treetopOf(s) !== at) return;
  const { buildings, ruin } = clearing(s, at);
  const { slots } = getClearing(mapFor(s.setup.map, s.terrain), at);
  if (buildings.length + (ruin ? 1 : 0) >= slots)
    s.treetop = { ...(buildings.at(-1) as { seat: Seat; name: string }) };
}
/** Of two equal buildings, an enemy removes the one that scores more. Whoever gives up their own keeps it there. */
function emptyTreetop(s: GameState, wasHit: boolean) {
  const { treetop } = s;
  const at = treetopOf(s);
  if (!treetop || !at) return;
  const isLeft = clearing(s, at).buildings.some((b) => b.seat === treetop.seat && b.name === treetop.name);
  if (wasHit || !isLeft) s.treetop = null;
}

function terrain({ terrain: t }: GameState): Terrain {
  if (!t) throw new Error('this map has no markers');
  return t;
}

/** Law 19.8.3. A militant faction unlocks the last card (19.8.2.2). */
function sitDown(rules: Rules, s: GameState, seat: Seat, faction: FactionId) {
  const module = moduleOf(rules, { faction });
  s.seats[seat] = seatFor(module);
  s.setup.factions[seat] = faction;
  if (module.ownClearing)
    s.board[module.ownClearing.id] = { warriors: {}, buildings: [], tokens: [], ruin: null };
  const left = (s.draft ?? []).filter((x) => x.faction !== faction);
  if (!s.setup.factions.includes(UNDRAFTED)) delete s.draft;
  else s.draft = module.isMilitant ? left.map(({ isLocked: _, ...card }) => card) : left;
}
