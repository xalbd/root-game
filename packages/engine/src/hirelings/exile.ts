import type { Option } from '../core/decisions.ts';
import type { Ctx, FrameHandler, Game, Self } from '../core/module.ts';
import type { ClearingId, HeldItem, Item, Seat } from '../core/types.ts';
import { battleOptions, takeBattle } from '../rules/actions.ts';
import { drawCards, takeRandomCard } from '../rules/cards.ts';
import type { SettingUp } from '../rules/hirelings.ts';
import { first, seatOf } from '../rules/hooks.ts';
import { movePieces } from '../rules/pieces.ts';
import {
  adjacentForests,
  at,
  clearingsAround,
  clearingsOf,
  craftedItems,
  handOf,
  isPresent,
  mapOf,
  mayChange,
  pawnAt,
} from '../rules/queries.ts';
import { fillRuins } from '../rules/ruins.ts';
import { score } from '../rules/score.ts';
import { dataOf, hireling, ownSeat, pawn, start } from './base.ts';

const LAW = '22.2';
const CLUBS = 3;
const TO_MOVE = 1;
const TO_BATTLE = 2;

const lair = (g: Game, seat: Seat) => {
  const place = pawnAt(g, seat);
  return place?.at === 'forest' ? place.forest : null;
};
const around = (g: Game, seat: Seat): ClearingId[] => {
  const forest = lair(g, seat);
  return forest === null ? [] : clearingsAround(g, forest);
};
const itemsOn = (g: Game, seat: Seat): HeldItem[] => seatOf(g, seat).items;
const ready = (g: Game, seat: Seat) => itemsOn(g, seat).filter((x) => !x.exhausted);
const exhaust = (c: Ctx, seat: Seat, count: number) => {
  const ids = ready(c, seat)
    .slice(0, count)
    .map((x) => x.id);
  if (ids.length > 0) c.emit({ type: 'itemsChanged', seat, ids, exhausted: true });
};

const setup: FrameHandler = {
  enter(c, f) {
    const { seat, by } = dataOf<SettingUp>(f);
    c.ask({
      seat: by,
      kind: 'exile.place',
      lawRef: '19.6.3',
      prompt: 'Put the Exile in any forest.',
      options: mapOf(c).forests.map(({ id }) => ({
        id: `place:${id}`,
        action: 'place',
        label: 'Place here',
        subject: { type: 'pawn', seat },
        from: { at: 'supply', seat },
        to: { at: 'forest', forest: id },
      })),
      unavailable: [],
    });
  },
  answer(c, f, _d, o) {
    const { seat } = dataOf<SettingUp>(f);
    c.pop();
    if (o.to?.at !== 'forest') throw new Error(`${o.id} is no forest`);
    c.emit({ type: 'pawnPlaced', seat, at: o.to });
    for (let n = 1; n <= CLUBS; n++)
      c.emit({
        type: 'itemMoved',
        item: { id: `club-${n}`, item: 'club' },
        from: { zone: 'box' },
        to: { zone: 'seat', seat },
      });
  },
};

type Hunt = { seat: Seat };
function deeds(g: Game, seat: Seat): Option[] {
  const forest = lair(g, seat);
  const left = ready(g, seat).length;
  if (forest === null) return [];
  const near = around(g, seat);
  return [
    ...(left >= TO_MOVE ? adjacentForests(g, forest) : []).map(
      (to): Option => ({
        id: `move:${to}`,
        action: 'move',
        label: 'Move the Exile',
        subject: { type: 'pawn', seat },
        from: { at: 'forest', forest },
        to: { at: 'forest', forest: to },
      }),
    ),
    ...(left >= TO_BATTLE ? battleOptions(g, seat, (x) => near.includes(x), seat, near) : []),
  ];
}
const hunt: FrameHandler = {
  enter(c, f) {
    const { seat } = dataOf<Hunt>(f);
    const options = deeds(c, seat);
    if (options.length === 0) return rest(c, seat);
    c.ask({
      seat,
      kind: 'exile.act',
      lawRef: LAW,
      prompt:
        'Exhaust 1 item to move the Exile to the next forest, or 2 to battle beside it. All turn face up again afterwards.',
      options: [...options, { id: 'done', action: 'done', label: 'No more' }],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.action === 'done') return rest(c, seat);
    if (o.action === 'battle') {
      exhaust(c, seat, TO_BATTLE);
      return takeBattle(c, seat, o);
    }
    if (o.from?.at !== 'forest' || o.to?.at !== 'forest') throw new Error(`${o.id} is no move`);
    exhaust(c, seat, TO_MOVE);
    movePieces(c, { actor: seat, from: o.from, to: o.to, pieces: [{ seat, kind: 'pawn', count: 1 }] });
  },
};
function rest(c: Ctx, seat: Seat) {
  c.pop();
  const ids = itemsOn(c, seat).flatMap((x) => (x.exhausted ? [x.id] : []));
  if (ids.length > 0) c.emit({ type: 'itemsChanged', seat, ids, exhausted: false });
}

/** For each kind of item in a Crafted Items box, since two of a kind are the same. */
const kinds = (items: HeldItem[]) => [...new Map(items.map((x) => [`${x.item}${x.exhausted}`, x])).values()];

/** Not `use:exile.0`, which is what only the controller can do. */
export const AID = 'use:exile.9';
export const exile = hireling({
  id: 'exile',
  pieces: pawn,
  setup: 'exile.setup',
  frames: { 'exile.setup': setup, 'exile.act': hunt },
  hooks: {
    maxRolledHits: (g, { seat }) => itemsOn(g, seat).length,
    takesHits(c, { seat }, count) {
      const tired = Math.min(count, ready(c, seat).length);
      exhaust(c, seat, tired);
      for (const { id, item } of itemsOn(c, seat).slice(0, count - tired))
        c.emit({
          type: 'itemMoved',
          item: { id, item },
          from: { zone: 'seat', seat },
          to: { zone: 'box' },
        });
    },
    forOthers: {
      options: (g, { seat }, who) => ({
        options: around(g, seat).some((x) => isPresent(g, x, who))
          ? kinds(craftedItems(g, who)).map(
              ({ id, item }): Option => ({
                id: `aid:${seat}:${id}`,
                action: AID,
                label: `The Exile: give the ${item} and draw a card`,
                subject: { type: 'item', id, item },
                from: { at: 'items', seat: who },
                points: 1,
              }),
            )
          : [],
        unavailable: [],
      }),
      take(c, { seat }, who, o) {
        if (o.action !== AID || o.subject?.type !== 'item') return false;
        const { id, item } = o.subject;
        const [from, to] = [who, seat].map((x) => ({ zone: 'seat', seat: x }) as const);
        if (from && to) c.emit({ type: 'itemMoved', item: { id, item }, from, to });
        score(c, [{ seat: who, points: 1, reason: 'an item for the Exile' }]);
        drawCards(c, who);
        return true;
      },
    },
  },
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options: (g, self) => (deeds(g, ownSeat(self)).length > 0 ? [start('act', 'move and battle')] : []),
        use: (c, self) => c.push('exile.act', 'next', { seat: ownSeat(self) } satisfies Hunt),
      },
    },
  ],
});

export type BrigandEvent = { type: 'robs'; by: Seat; item: Item; from: Seat };
export const brigand = hireling({
  id: 'brigand',
  evolve: () => {},
  redact: (e) => e,
  setup: 'brigand.setup',
  frames: {
    'brigand.setup': {
      enter(c) {
        c.pop();
        fillRuins(c);
      },
    },
  },
  // Each of them once.
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options: (g, self) => searches(g, self),
        use(c, { seat }, o) {
          if (o.to?.at !== 'clearing') throw new Error(`${o.id} is nowhere`);
          search(c, seat, o.to.clearing);
        },
      },
    },
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options: (g, self) => robberies(g, self),
        use(c, self, o) {
          const { seat } = self;
          if (o.subject?.type !== 'item' || o.target === undefined) throw new Error(`${o.id} robs nobody`);
          const event: BrigandEvent = { type: 'robs', by: seat, item: o.subject.item, from: o.target };
          c.emit({ type: 'faction', seat: ownSeat(self), event });
          c.emit({ type: 'itemsChanged', seat, ids: [o.subject.id], exhausted: true });
          takeRandomCard(c, o.target, { zone: 'hand', seat });
        },
      },
    },
  ],
});

/** Any ruin in a clearing with pieces of whoever controls it. */
const searches = (g: Game, { seat }: Self): Option[] =>
  clearingsOf(g)
    .filter((x) => (at(g, x).ruin?.items.length ?? 0) > 0 && isPresent(g, x, seat) && mayChange(g, seat, x))
    .map((x) => ({
      id: `search:${x}`,
      action: 'search',
      label: 'take the item from a ruin',
      to: { at: 'clearing', clearing: x },
    }));
function search(c: Ctx, seat: Seat, clearing: ClearingId) {
  const from = { zone: 'ruin', clearing } as const;
  const [found] = at(c, clearing).ruin?.items ?? [];
  if (!found) throw new Error('nothing to find here');
  const item = { ...found };
  const take = first(c, seat, (h) => h.takesItem);
  if (take) take(c, seat, item, from);
  else c.emit({ type: 'itemMoved', item, from, to: { zone: 'seat', seat } });
  if (at(c, clearing).ruin?.items.length === 0) c.emit({ type: 'ruinRemoved', at: clearing });
}
/** Any player who shares a clearing with them and has a card, for any crafted item that is face up. */
function robberies(g: Game, { seat }: Self): Option[] {
  const here = clearingsOf(g).filter((x) => isPresent(g, x, seat));
  const victims = [...g.s.seats.keys()].filter(
    (x) => x !== seat && handOf(g, x).length > 0 && here.some((y) => isPresent(g, y, x)),
  );
  return kinds(craftedItems(g, seat).filter((x) => !x.exhausted)).flatMap(({ id, item }) =>
    victims.map(
      (target): Option => ({
        id: `rob:${id}:${target}`,
        action: 'rob',
        label: `exhaust the ${item} to take a random card from`,
        subject: { type: 'item', id, item },
        from: { at: 'items', seat },
        target,
      }),
    ),
  );
}
