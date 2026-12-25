import { getCard } from '../content/index.ts';
import { FORGE_ITEMS } from '../content/landmarks.ts';
import type { Option, Unavailable } from '../core/decisions.ts';
import type { Crafter, Ctx, FrameHandler, Game } from '../core/module.ts';
import type { CardId, ClearingId, ClearingSuit, CraftCost, ItemPiece, Seat } from '../core/types.ts';
import { discard, drawCards } from './cards.ts';
import { allSources, factionOf, first, seatOf, sourcesOf } from './hooks.ts';
import {
  clearingsOf,
  handOf,
  isPresent,
  mapOf,
  mayChange,
  placesOf,
  printedSuit,
  suitsOf,
} from './queries.ts';
import { score } from './score.ts';
import { runTriggers } from './triggers.ts';

/** Crafters for a faction that activates its buildings or tokens, such as workshops. */
export function pieceCrafters(g: Game, seat: Seat, name: string): Crafter[] {
  const places = placesOf(g, seat, name);
  return clearingsOf(g).flatMap((at) =>
    places.filter((p) => p === at).map((_, n) => ({ id: `${name}:${at}:${n}`, suits: suitsOf(g, at), at })),
  );
}

/** How many pieces of this name there were activated this turn. The ids are those of `pieceCrafters`. */
export const activatedAt = (g: Game, name: string, at: ClearingId): number =>
  g.s.turn.activated.filter((id) => id.startsWith(`${name}:${at}:`)).length;

/** Law 4.1.1: pieces that can still be activated this turn, except where somebody forbids it (17.2.3). */
export const readyCrafters = (g: Game, seat: Seat): Crafter[] =>
  factionOf(g, seat)
    .crafters(g, seat)
    .concat(extras(g, seat).map((x) => x.crafter))
    .filter((x) => !g.s.turn.activated.includes(x.id) && (x.at === undefined || mayChange(g, seat, x.at)));

const extras = (g: Game, seat: Seat) =>
  sourcesOf(g, seat).flatMap(({ hooks, self }) =>
    (hooks.extraCrafters?.(g, self) ?? []).map((crafter) => ({ crafter, hooks, self })),
  );
const kindOf = ({ suits, name }: Crafter) => [suits.join('/'), ...(name ? [name] : [])].join(' ');

/** Every different way to pay, leaving out those that only swap pieces of the same suit. */
export function payments(cost: CraftCost, ready: readonly Crafter[]): Crafter[][] {
  const kinds = [...Map.groupBy(ready, kindOf).values()];
  const used = kinds.map(() => 0);
  const found = new Map<string, Crafter[]>();
  const ordered = cost.toSorted((a, b) => Number(a === 'any') - Number(b === 'any'));
  const pay = (i: number) => {
    const need = ordered[i];
    if (need === undefined) {
      const key = used.join();
      if (!found.has(key))
        found.set(
          key,
          kinds.flatMap((group, k) => group.slice(0, used[k])),
        );
      return;
    }
    kinds.forEach((group, k) => {
      const suits = group[0]?.suits ?? [];
      const fits = need === 'any' ? suits.length > 0 : suits.includes(need);
      if (!fits || (used[k] ?? 0) >= group.length) return;
      used[k] = (used[k] ?? 0) + 1;
      pay(i + 1);
      used[k] = (used[k] ?? 0) - 1;
    });
  };
  pay(0);
  return [...found.values()];
}

type Plan = { option: Option; card: CardId; crafters: Crafter[] };

/** Why a card can't be crafted however much there is to pay with, or null if it can. */
export function obstacle(g: Game, seat: Seat, card: CardId): string | null {
  const info = getCard(card);
  switch (info.kind) {
    case 'item':
      if (!itemInSupply(g, info.item)) return 'The item is no longer in the supply.';
      return isAtForge(g, info.item) && !isPresent(g, forgeOf(g) as ClearingId, seat)
        ? 'This item lies on the card of the Legendary Forge, and you have no pieces in its clearing.'
        : null;
    case 'effect': {
      if (!g.rules.effects[info.effect]) return 'This card has no effect in this version of the game.';
      const same = (x: CardId) => {
        const there = getCard(x);
        return there.kind === 'effect' && there.effect === info.effect;
      };
      const { play } = seatOf(g, seat);
      if (info.lasting && play.some(same)) return 'You already have this effect.'; // 4.1.4
      const { family } = g.rules.effects[info.effect] ?? {};
      const familyOf = (x: CardId) => {
        const there = getCard(x);
        return there.kind === 'effect' ? g.rules.effects[there.effect]?.family : undefined;
      };
      return family && play.some((x) => familyOf(x) === family)
        ? `You already have another ${family} card.`
        : null;
    }
    default:
      return 'This card has nothing to craft.';
  }
}
const forgeOf = (g: Game) => mapOf(g).landmarks?.find((x) => x.id === 'legendaryforge')?.at;
/** Whether this kind of item lies on the card of the Legendary Forge. If one does, all of its kind do. */
export function isAtForge(g: Game, item: string): boolean {
  const at = forgeOf(g);
  return at !== undefined && FORGE_ITEMS[printedSuit(g, at)].some((x) => x === item);
}
const itemInSupply = (g: Game, item: string): ItemPiece | undefined => g.s.items.find((x) => x.item === item);

function plans(g: Game, seat: Seat, others?: Crafter[]): Plan[] {
  const ready = others ?? readyCrafters(g, seat);
  const limit = others ? Infinity : (factionOf(g, seat).craftLimit?.(g, seat) ?? Infinity);
  return handOf(g, seat).flatMap((card) => {
    const info = getCard(card);
    if (!('cost' in info) || obstacle(g, seat, card)) return [];
    const ways = payments(info.cost, ready).filter((way) => way.filter((x) => !x.name).length <= limit);
    const lasting = info.kind === 'effect' && info.lasting;
    return ways.map((crafters): Plan => {
      const paid = describe(crafters);
      return {
        card,
        crafters,
        option: {
          id: `craft:${card}:${crafters.map((x) => x.id).join('+')}`,
          action: 'craft',
          label: ways.length > 1 ? `Craft ${info.name} with ${paid}` : `Craft ${info.name}`,
          subject: { type: 'card', card },
          from: { at: 'hand', seat },
          to: lasting ? { at: 'play', seat } : { at: 'discard' },
        },
      };
    });
  });
}
function describe(crafters: Crafter[]): string {
  const bySuit = Map.groupBy(crafters, kindOf);
  return [...bySuit].map(([suits, list]) => list[0]?.name ?? `${list.length} ${suits}`).join(', ');
}

/**
 * Law 4.1. Ask for this whenever the player holds any card, even if `options` is empty: skipping the question tells
 * everyone that they hold nothing they can craft. `others` are pieces to craft with instead of the player's own.
 */
export function craftOptions(
  g: Game,
  seat: Seat,
  others?: Crafter[],
): { options: Option[]; unavailable: Unavailable[] } {
  const options = plans(g, seat, others).map((p) => p.option);
  if (options.length > 0) return { options, unavailable: [] };
  const reasons = new Set(
    handOf(g, seat).flatMap((card) => ('cost' in getCard(card) ? (obstacle(g, seat, card) ?? []) : [])),
  );
  const [only] = reasons;
  const reason =
    only && reasons.size === 1 && handOf(g, seat).length === 1
      ? only
      : 'You have no card that you can craft with the pieces you can still activate.';
  return { options, unavailable: [{ action: 'craft', reason, lawRef: '4.1' }] };
}

/**
 * Activate what a choice from `craftOptions` takes. Returns the card, which is still in the hand, and the crafters.
 * Without `craftCard`, its benefit is ignored (Law 11.5.3.1).
 */
export function payToCraft(
  c: Ctx,
  seat: Seat,
  o: Option,
  others?: Crafter[],
): { card: CardId; crafters: Crafter[] } {
  const plan = plans(c, seat, others).find((p) => p.option.id === o.id);
  if (!plan) throw new Error(`${o.id} can't be crafted`);
  const extra = others ? [] : extras(c, seat);
  const helping = extra.filter(({ crafter }) => plan.crafters.some((x) => x.id === crafter.id));
  for (const { hooks, self, crafter } of helping) hooks.useCrafter?.(c, self, crafter.id);
  const ids = plan.crafters.filter((x) => !extra.some((y) => y.crafter.id === x.id)).map((x) => x.id);
  if (ids.length === 0) return plan;
  const { activate } = factionOf(c, seat);
  if (activate && !others) activate(c, seat, ids);
  else {
    const at = [...new Set(plan.crafters.flatMap((x) => x.at ?? []))];
    c.emit({ type: 'craftersActivated', seat, ids, at });
  }
  return plan;
}
/** Carry out a choice from `craftOptions`. */
export function craftCard(c: Ctx, seat: Seat, o: Option, others?: Crafter[]) {
  craftFor(c, seat, payToCraft(c, seat, o, others).card);
}
/** Craft a card from the hand that is paid for. */
export function craftFor(c: Ctx, seat: Seat, card: CardId) {
  c.emit({ type: 'cardCrafted', seat, card });
  c.emit({ type: 'cardMoved', card, from: { zone: 'hand', seat }, to: { zone: 'play', seat } });
  const info = getCard(card);
  if (info.kind === 'effect' && info.lasting) return; // 4.1.3
  c.push('craft', 'resolve', { seat, card });
}

/** Law 4.1.2: an immediate effect, or an item. The card lies open until it is resolved, then it is discarded. */
export const craft: FrameHandler = {
  enter(c, f) {
    const { seat, card } = f.data as { seat: Seat; card: CardId };
    const info = getCard(card);
    if (f.step === 'discard') {
      if (info.kind === 'effect' && c.rules.effects[info.effect]?.reshuffles) intoDeck(c, seat, card);
      else discard(c, seat, card, { zone: 'play', seat });
      return c.pop();
    }
    c.goto('discard');
    const instead = first(c, seat, (h, self) =>
      info.kind === 'item' ? (h.insteadOfDiscarding?.(c, self, card) ?? undefined) : undefined,
    );
    if (instead) {
      c.pop();
      c.push(instead.kind, instead.step, instead.data);
    }
    if (info.kind === 'item') return takeItem(c, seat, info.item, info.points);
    if (info.kind !== 'effect') throw new Error(`${card} has no effect`);
    const effect = c.rules.effects[info.effect];
    if (!effect?.craft) throw new Error(`${info.effect} has no immediate effect`);
    effect.craft(c, { seat, card });
  },
};

function intoDeck(c: Ctx, seat: Seat, card: CardId) {
  c.emit({ type: 'cardMoved', card, from: { zone: 'play', seat }, to: { zone: 'deck' } });
  c.emit({ type: 'deckShuffled', order: c.shuffle([...c.s.deck]), keepsDiscard: true });
}

export function takeItem(c: Ctx, seat: Seat, name: string, printed: number) {
  // Below what follows, so it runs after that.
  runTriggers(
    c,
    allSources(c).flatMap(({ hooks, self }) =>
      self.seat === seat ? [] : (hooks.onOthersItem?.(c, self, seat) ?? []),
    ),
    null,
  );
  const item = itemInSupply(c, name);
  if (!item) throw new Error(`no ${name} left`);
  const own = first(c, seat, (h, self) => h.onItemCrafted && { take: h.onItemCrafted, self });
  const bonus = first(c, seat, (h) => h.itemBonus);
  const forged = isAtForge(c, name);
  if (own) {
    own.take(c, own.self, { ...item }, printed);
    if (bonus) score(c, [{ seat, ...bonus }]); // 14.2.3
    if (forged) fromForge(c, seat);
    return;
  }
  c.emit({ type: 'itemMoved', item: { ...item }, from: { zone: 'supply' }, to: { zone: 'seat', seat } });
  const points = first(c, seat, (h, self) => h.itemPoints?.(c, self, printed)) ?? printed;
  score(c, [{ seat, points, reason: 'crafting an item' }, ...(bonus ? [{ seat, ...bonus }] : [])]);
  if (forged) fromForge(c, seat);
}
/** Also with Disdain for Trade or Contempt for Trade. */
function fromForge(c: Ctx, seat: Seat) {
  score(c, [{ seat, points: 1, reason: 'the Legendary Forge' }]);
  drawCards(c, seat);
}

/** How many ready crafters there are of each suit. */
export function craftingPower(g: Game, seat: Seat): Partial<Record<ClearingSuit, number>> {
  const power: Partial<Record<ClearingSuit, number>> = {};
  for (const { suits } of readyCrafters(g, seat)) {
    for (const suit of suits) power[suit] = (power[suit] ?? 0) + 1;
  }
  return power;
}
