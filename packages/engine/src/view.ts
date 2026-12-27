import { findCard, getClearing } from './content/index.ts';
import { championsOf } from './core/champions.ts';
import type { FactionEvent, GameEvent, PublicEvent } from './core/events.ts';
import { hirelingIn, hirelingSeats, moduleOf, seatState } from './core/hirelings.ts';
import type { BattleSide, FactionModule, Game, Rules } from './core/module.ts';
import type { BattleView, HirelingView, PieceView, PlayerView, SeatView } from './core/playerView.ts';
import type { CardId, ClearingId, GameState, Seat, Zone } from './core/types.ts';
import { rules as appRules } from './game.ts';
import { activatedAt, craftingPower, isAtForge } from './rules/craft.ts';
import { factionOf } from './rules/hooks.ts';
import {
  battleIn,
  certainHits,
  isDefenseless,
  maxRolled,
  totalHits,
  whatStopsRolled,
} from './rules/inBattle.ts';
import {
  at,
  clearingsOf,
  handOf,
  mapOf,
  printedSuit,
  rulerOf,
  suitsOf,
  warriorsAt,
} from './rules/queries.ts';

/**
 * What one viewer may know. This is an allow-list: name each public field here, and never copy state across
 * wholesale, so that forgetting something hides it instead of leaking it.
 */
export function viewFor(s: GameState, viewer: Seat | null, rules: Rules = appRules): PlayerView {
  const g: Game = { s, rules };
  const clearings = clearingsOf(g).map((id) => {
    const { warriors, buildings, tokens, ruin } = at(g, id);
    return {
      id,
      suit: printedSuit(g, id),
      ...suitsNow(g, id),
      warriors: { ...warriors },
      buildings: piecesAt(g, id, buildings, viewer),
      tokens: piecesAt(g, id, tokens, viewer),
      slots: getClearing(mapOf(g), id).slots,
      ruin: ruin !== null, // never what is under it
      ...(ruin && ruin.items.length > 0 && { ruinItems: ruin.items.length }),
      ...(viewer !== null && ruin?.seenBy?.includes(viewer) && { underRuin: ruin.items.map((x) => x.item) }),
      ruler: rulerOf(g, id),
    };
  });
  const ownClearings = [...s.seats.keys()].flatMap((seat) => {
    const own = factionOf(g, seat).ownClearing;
    return own
      ? [{ id: own.id, seat, warriors: warriorsAt(g, own.id, seat), nextTo: own.nextTo(g, seat) }]
      : [];
  });
  const forge = [...new Set(s.items.map((x) => x.item))].filter((item) => isAtForge(g, item));
  return {
    you: viewer,
    mapId: s.setup.map,
    turn: { seat: s.turn.seat, number: s.turn.number, phase: s.turn.phase },
    targetScore: s.setup.targetScore,
    seats: [...s.seats.keys()].map((seat) =>
      seatView(g, seat, viewer, clearings.filter((c) => c.ruler === seat).length),
    ),
    clearings,
    ...(ownClearings.length > 0 && { ownClearings }),
    ...(s.forests && { forests: forestsView(s.forests) }),
    ...(s.camps && {
      camps: Object.fromEntries(Object.entries(s.camps).map(([id, here]) => [id, { ...here }])),
    }),
    ...(s.terrain && { terrain: s.terrain }),
    ...(s.scorched && { scorched: [...s.scorched] }),
    pawns: { ...s.pawns },
    itemSupply: s.items.map(({ id, item }) => ({ id, item })),
    hand: viewer === null ? [] : [...handOf(g, viewer)],
    own: viewer === null ? null : (factionOf(g, viewer).secrets?.(g, viewer) ?? null),
    deckCount: s.deck.length,
    ...(s.deck.slice(-1).some(isFrog) && { frogOnDeck: true as const }),
    discard: [...s.discard],
    ...(s.draft && { draft: s.draft.map((card) => ({ ...card })) }),
    ...(s.pond && { pond: [...s.pond] }),
    available: [...s.available],
    ...(s.market && {
      market: s.market.map(({ card, by }) => ({ by, card: by !== null && by === viewer ? card : null })),
    }),
    ...(s.treetop && { treetop: { ...s.treetop } }),
    ...(forge.length > 0 && { forge }),
    battle: battleView(g),
    waitingOn: s.pending.map(({ seat, as, kind, lawRef }) => ({
      seat,
      ...(as !== undefined && { as }),
      kind,
      lawRef,
    })),
    decisions: s.pending
      .filter((p) => p.seat === viewer)
      .map(({ id, seat, as, kind, lawRef, prompt, options, unavailable, refused }) => ({
        id,
        seat,
        ...(as !== undefined && { as }),
        kind,
        lawRef,
        prompt,
        options,
        unavailable,
        ...(refused ? { refused } : {}),
      })),
    winners: [...s.winners],
    ...(s.hirelings && {
      hirelings: hirelingSeats(s).map((seat) => hirelingView(g, seat)),
      hiring: { markers: [...(s.hiring?.markers ?? [])], earned: { ...s.hiring?.earned } },
    }),
  };
}

const isFrog = (card: CardId) => findCard(card)?.suit === 'frog';
/** Law 16.2.1.1. */
function suitsNow(g: Game, id: ClearingId) {
  const suits = suitsOf(g, id);
  return suits.length === 1 && suits[0] === printedSuit(g, id) ? {} : { suits };
}

const forestsView = (forests: NonNullable<GameState['forests']>) =>
  Object.fromEntries(
    Object.entries(forests).map(([id, tokens]) => [id, tokens.map(({ seat, name }) => ({ seat, name }))]),
  );

function piecesAt(
  g: Game,
  id: ClearingId,
  pieces: { seat: Seat; name: string }[],
  viewer: Seat | null,
): PieceView[] {
  const activated = new Map<string, number>();
  return pieces.map(({ seat, name }) => {
    const left =
      seat === g.s.turn.seat
        ? (activated.get(name) ?? activatedAt(g, factionOf(g, seat).pieces[name]?.craftsAs ?? name, id))
        : 0;
    activated.set(name, left - 1);
    const face = factionOf(g, seat).faceOf?.(g, seat, name, id, seat === viewer);
    return { seat, name, ...(face && { face }), ...(left > 0 && { activated: true as const }) };
  });
}

function seatView(g: Game, seat: Seat, viewer: Seat | null, clearingsRuled: number): SeatView {
  const st = g.s.seats[seat];
  if (!st) throw new Error(`no seat ${seat}`);
  const module = factionOf(g, seat);
  return {
    seat,
    faction: st.faction,
    score: st.score,
    victory: st.victory,
    supply: { ...st.supply },
    ...(module.champions && {
      champions: module.champions.names.map((name) => ({ name, at: championsOf(st, module)[name] ?? null })),
    }),
    boxed: st.boxed,
    ...(st.boxes && {
      boxes: Object.fromEntries(Object.entries(st.boxes).map(([box, kept]) => [box, { ...kept }])),
    }),
    handCount: handOf(g, seat).length,
    ...(g.s.pond && { frogsInHand: handOf(g, seat).filter(isFrog).length }),
    ...(module.openHand && { hand: [...handOf(g, seat)] }),
    clearingsRuled,
    crafting: craftingPower(g, seat),
    items: st.items.map(({ id, item, exhausted, damaged }) => ({ id, item, exhausted, damaged })),
    play: [...st.play],
    piles: Object.fromEntries(
      Object.entries(st.piles).map(([name, cards]) => [
        name,
        { count: cards.length, cards: seesPile(module, name, viewer === seat) ? [...cards] : null },
      ]),
    ),
    summary: module.summary(g, seat),
  };
}

function hirelingView(g: Game, seat: Seat): HirelingView {
  const h = hirelingIn(g.s, seat);
  if (!h) throw new Error(`no hireling at ${seat}`);
  const { id, controller, left, state } = h;
  const open = Object.values(state.piles).flat();
  return {
    seat,
    id,
    controller,
    left,
    supply: { ...state.supply },
    boxed: state.boxed,
    ...(open.length > 0 && { cards: open }),
    items: state.items.map(({ id, item, exhausted, damaged }) => ({ id, item, exhausted, damaged })),
    summary: factionOf(g, seat).summary(g, seat),
  };
}

function battleView(g: Game): BattleView | null {
  const b = battleIn(g);
  if (!b) return null;
  const { attacker, defender, ally, guards, banishes, dice, sides } = b;
  const [stopsAttacker, stopsDefender] = [
    whatStopsRolled(g, b, 'attacker'),
    whatStopsRolled(g, b, 'defender'),
  ];
  const sure = { attacker: certainHits(g, b, 'attacker'), defender: certainHits(g, b, 'defender') };
  return {
    attacker,
    defender,
    ally,
    ...(guards && { guards: [...guards] }),
    ...(banishes && { banishes }),
    at: b.at,
    stage: g.s.stack.findLast((f) => f.kind === 'battle')?.step ?? '',
    most: { attacker: maxRolled(g, b, 'attacker'), defender: maxRolled(g, b, 'defender') },
    ...((stopsAttacker || stopsDefender) && {
      stoppedBy: {
        ...(stopsAttacker && { attacker: stopsAttacker }),
        ...(stopsDefender && { defender: stopsDefender }),
      },
    }),
    ...(!dice && sure.attacker.length + sure.defender.length > 0 && { sure }),
    ...(!dice && isDefenseless(g, b) && { defenseless: true as const }),
    dice: dice && [...dice],
    rolls: dice && { attacker: rollOf(sides.attacker), defender: rollOf(sides.defender) },
    hits: dice && { attacker: totalHits(sides.attacker), defender: totalHits(sides.defender) },
  };
}

const rollOf = ({ rolled, capped, stoppedBy, extra, ignored, from }: BattleSide) => ({
  rolled,
  capped,
  ...(stoppedBy && { stoppedBy }),
  extra,
  ignored,
  ...(from && { from: from.map(({ name, count }) => ({ name, count })) }),
});

function seesPile(module: FactionModule, name: string, isOwner: boolean): boolean {
  const visibility = module.piles?.[name];
  if (!visibility) throw new Error(`pile ${name} of ${module.id} has no visibility`);
  return visibility === 'all' || (visibility === 'owner' && isOwner);
}

/**
 * Every event type is listed, so a new one won't compile until someone decides who may see it. The default
 * throws rather than passing an unknown event through.
 */
export function redactEvent(
  s: Pick<GameState, 'setup' | 'hirelings'>,
  e: GameEvent,
  viewer: Seat | null,
  rules: Rules = appRules,
): PublicEvent {
  const moduleAt = (seat: Seat): FactionModule => {
    const { factions } = s.setup;
    return moduleOf(rules, { faction: factions[seat] ?? s.hirelings?.[seat - factions.length]?.id ?? '' });
  };
  const sees = (z: Zone): boolean => {
    switch (z.zone) {
      case 'deck':
        return false;
      case 'hand':
        return z.seat === viewer || moduleAt(z.seat).openHand === true;
      case 'pile':
        return seesPile(moduleAt(z.seat), z.pile, z.seat === viewer);
      case 'discard':
      case 'pond':
      case 'available':
      case 'play':
        return true;
      default:
        z satisfies never;
        throw new Error('this place has no visibility rule');
    }
  };
  switch (e.type) {
    case 'cardMoved':
      return { ...e, card: sees(e.from) || sees(e.to) ? e.card : null };
    case 'deckShuffled':
      return { type: 'deckShuffled', ...(e.keepsDiscard && { keepsDiscard: true }) };
    case 'pileShuffled':
      return { type: 'pileShuffled', seat: e.seat, pile: e.pile };
    case 'pileFilled': {
      const { type, seat, pile, cards } = e;
      const seen = sees({ zone: 'pile', seat, pile });
      return { type, seat, pile, count: cards.length, cards: seen ? cards : null };
    }
    case 'handShown': {
      const { type, seat, to, cards } = e;
      const seen = viewer === to || sees({ zone: 'hand', seat });
      return { type, seat, to, count: cards.length, cards: seen ? cards : null };
    }
    case 'marketStocked':
      return { type: 'marketStocked', count: e.cards.length };
    case 'marketSwapped': {
      const seen = sees({ zone: 'hand', seat: e.seat });
      return { ...e, gives: seen ? e.gives : null, takes: seen ? e.takes : null };
    }
    case 'ruinsFilled':
      return { type: 'ruinsFilled' };
    case 'ruinSeen':
      return { ...e, items: viewer === e.seat ? [...e.items] : null };
    case 'faction': {
      const module = moduleAt(e.seat);
      const event: FactionEvent = module.redact(e.event, viewer === e.seat);
      return { type: 'faction', seat: e.seat, faction: module.id, event };
    }
    case 'pondOpened':
    case 'turnStarted':
    case 'phaseStarted':
    case 'ruleTreated':
    case 'startingClearing':
    case 'draftDealt':
    case 'factionDrafted':
    case 'piecesPlaced':
    case 'forestsFilled':
    case 'warriorsCamped':
    case 'tokenTurned':
    case 'piecesMoved':
    case 'ferryMoved':
    case 'pathOpened':
    case 'landmarksDealt':
    case 'landmarkPlaced':
    case 'warriorsReturned':
    case 'piecesRemoved':
    case 'pawnPlaced':
    case 'warriorsBoxed':
    case 'warriorsKept':
    case 'itemMoved':
    case 'itemsChanged':
    case 'ruinKept':
    case 'ruinRemoved':
    case 'clearingScorched':
    case 'craftersActivated':
    case 'cardCrafted':
    case 'abilityUsed':
    case 'named':
    case 'battleStarted':
    case 'battleJoined':
    case 'ambushPlayed':
    case 'ambushDeclined':
    case 'diceRolled':
    case 'hitsCounted':
    case 'battleEnded':
    case 'scored':
    case 'victoryChanged':
    case 'gameWon':
    case 'hirelingEarned':
    case 'hirelingHired':
    case 'hirelingTired':
      return e;
    default:
      e satisfies never;
      throw new Error('this event has no visibility rule');
  }
}

/**
 * Whether everybody could already know everything that these events tell. If not, the player whose choice led to them
 * can't simply undo it.
 */
export function revealsNothing(
  s: GameState,
  by: Seat,
  events: GameEvent[],
  rules: Rules = appRules,
): boolean {
  const visibilityOf = (seat: Seat, pile: string) => moduleOf(rules, seatState(s, seat)).piles?.[pile];
  const hidesCards = (seat: Seat) =>
    Object.entries(s.seats[seat]?.piles ?? {}).some(
      ([pile, cards]) => cards.length > 0 && visibilityOf(seat, pile) === 'owner',
    );
  return !events.some((e) => {
    switch (e.type) {
      // 8.2.4: which supporters go with a base tells something, even if none do.
      case 'piecesRemoved':
        return e.pieces.some((p) => p.kind === 'building' && p.seat !== by && hidesCards(p.seat));
      case 'marketSwapped':
      case 'diceRolled':
      case 'hirelingHired':
      case 'deckShuffled':
      case 'handShown':
      case 'pileFilled':
      case 'pileShuffled':
      case 'ruinsFilled':
      case 'ruinSeen':
      case 'draftDealt':
        return true;
      case 'itemMoved':
        return e.from.zone === 'ruin';
      case 'faction':
        return moduleOf(rules, seatState(s, e.seat)).reveals?.(e.event) ?? false;
      case 'cardMoved': {
        const { from, to } = e;
        if (from.zone === 'deck') return true;
        if (from.zone !== 'hand' && from.zone !== 'pile') return false;
        if (from.zone === 'pile') {
          const visibility = visibilityOf(from.seat, from.pile);
          if (visibility === 'all') return false;
          if (visibility === 'none') return true;
        }
        // Showing your own card is your own choice. Another player's card, or telling only one of them, is not.
        return from.seat !== by || ('seat' in to && to.seat !== from.seat);
      }
      default:
        return false;
    }
  });
}
