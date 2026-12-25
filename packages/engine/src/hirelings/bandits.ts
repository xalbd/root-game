import { pathKey } from '../content/terrain.ts';
import type { Option } from '../core/decisions.ts';
import type { FactionEvent, MovedGroup } from '../core/events.ts';
import type { Ctx, FrameHandler, Game } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { type Hired, placeAmong, type SettingUp } from '../rules/hirelings.ts';
import { factionOf, seatOf } from '../rules/hooks.ts';
import { inClearing, placePieces, removePieces } from '../rules/pieces.ts';
import {
  canPlace,
  controllerIn,
  inSupply,
  isEnemy,
  isPresent,
  mapOf,
  removableAt,
  warriorsAt,
} from '../rules/queries.ts';
import { pathOf } from '../rules/terrain.ts';
import { atController, dataOf, hireling, ownSeat, placesWith, start, warriors } from './base.ts';
import { oneAtEach } from './frames.ts';

const LAW = '22.2';
const COUNT = 4;
const ONE = { warrior: 1 };

/** The paths with a bandit, as the ids of their clearings with a dash. */
type Own = { paths: string[] };
export type BanditsSummary = Own;
export type BanditsEvent =
  { type: 'lurks' | 'leaves'; path: string } | { type: 'robs'; path: string; from: Seat };
const pathsOf = (g: Game, seat: Seat) => (seatOf(g, seat).own as Own).paths;
const tell = (c: Ctx, seat: Seat, event: BanditsEvent) => c.emit({ type: 'faction', seat, event });

type Placing = { seat: Seat; by: Seat; left: number };
/** Law 22.3.5: never on a river. During the setup on any path, and then only next to the controller. */
function freePaths(g: Game, seat: Seat): string[] {
  const by = controllerIn(g, seat);
  const taken = pathsOf(g, seat);
  return mapOf(g)
    .paths.filter((path) => by === null || path.some((end) => isPresent(g, end, by)))
    .map(pathKey)
    .filter((path) => !taken.includes(path));
}
const onPath = (path: string, action: string, label: string): Option => ({
  id: `${action}:${path}`,
  action,
  label,
  subject: { type: 'path', path },
});
const placing: FrameHandler = {
  enter(c, f) {
    const { seat, by, left } = dataOf<Placing>(f);
    const paths = freePaths(c, seat);
    if (left === 0 || paths.length === 0) return c.pop();
    const taken = pathsOf(c, seat);
    const isFull = taken.length >= COUNT;
    const ask = { seat: by, lawRef: by === seat ? LAW : '19.6.3', unavailable: [] };
    if (isFull)
      return c.ask({
        ...ask,
        kind: 'bandits.remove',
        prompt: 'All bandits are on the map. Take one away, to place it on another path.',
        options: taken.map((path) => onPath(path, 'takeBandit', 'Take the bandit from')),
      });
    c.ask({
      ...ask,
      kind: 'bandits.place',
      prompt:
        by === seat
          ? 'Place a bandit on a path next to a clearing with your pieces.'
          : 'Place 2 bandits, each on a path of its own.',
      options: paths.map((path) => onPath(path, 'placeBandit', 'Place a bandit on')),
    });
  },
  answer(c, f, _d, o) {
    const { seat, by, left } = dataOf<Placing>(f);
    if (o.subject?.type !== 'path') throw new Error(`${o.id} is no path`);
    const { path } = o.subject;
    if (o.action === 'takeBandit') return tell(c, seat, { type: 'leaves', path });
    c.goto('next', { seat, by, left: left - 1 } satisfies Placing);
    tell(c, seat, { type: 'lurks', path });
  },
};

const robbedOn = (g: Game, seat: Seat, m: Parameters<typeof pathOf>[1]): string | null => {
  const path = pathOf(g, m);
  return path !== null && pathsOf(g, seat).includes(path) ? path : null;
};
/** `seat` moved past a bandit of `bandits`. */
type Robbed = { seat: Seat; at: ClearingId; pieces: MovedGroup[]; bandits: Seat; path: string };
/** What whoever moved can give up: one of the pieces, or an item of a pawn that has some. */
function losses(g: Game, { at, pieces }: Robbed): Option[] {
  return pieces.flatMap(({ seat, kind, name = kind }): Option[] => {
    if (kind === 'pawn') {
      if (!factionOf(g, seat).keepsItems) return [];
      const whole = seatOf(g, seat).items.filter((x) => !x.damaged);
      const alike = new Map(whole.map((x) => [`${x.item}${x.exhausted}`, x]));
      return [...alike.values()].map(({ id, item }) => ({
        id: `damage:${id}`,
        action: 'damage',
        label: `Damage the ${item}`,
        subject: { type: 'item', id, item },
        from: { at: 'items', seat },
      }));
    }
    if (!removableAt(g, at, seat).some((p) => p.kind === kind && p.name === name)) return [];
    return [
      {
        id: `lose:${seat}:${name}`,
        action: 'lose',
        label: 'Remove',
        subject: name === 'warrior' ? { type: 'warrior', seat } : { type: 'piece', seat, kind, name },
        from: inClearing(at),
        to: { at: 'supply', seat },
      },
    ];
  });
}
const robbery: FrameHandler = {
  enter(c, f) {
    const data = dataOf<Robbed>(f);
    const options = losses(c, data);
    const [only] = options;
    if (!only) return c.pop();
    tell(c, data.bandits, { type: 'robs', path: data.path, from: data.seat });
    if (options.length === 1) return give(c, data, only);
    c.ask({
      seat: data.seat,
      kind: 'bandits.rob',
      lawRef: LAW,
      prompt: 'Highway Bandits: choose what you lose for moving past them.',
      options,
      unavailable: [],
    });
  },
  answer: (c, f, _d, o) => give(c, dataOf<Robbed>(f), o),
};
function give(c: Ctx, { at, seat: by }: Robbed, { subject }: Option) {
  c.pop();
  if (subject?.type === 'item') {
    const seat = [...c.s.seats.keys()].find((x) => seatOf(c, x).items.some((i) => i.id === subject.id));
    if (seat !== undefined) c.emit({ type: 'itemsChanged', seat, ids: [subject.id], damaged: true });
    return;
  }
  if (subject?.type !== 'warrior' && subject?.type !== 'piece') throw new Error('nothing to lose');
  const { seat } = subject;
  const kind = subject.type === 'piece' ? subject.kind : 'warrior';
  const name = subject.type === 'piece' ? subject.name : 'warrior';
  if (kind === 'pawn') throw new Error('a pawn is no piece to lose');
  removePieces(c, 'effect', [{ seat, kind, name, count: 1, at, by }]);
}

export const bandits = hireling({
  id: 'bandits',
  initial: (): Own => ({ paths: [] }),
  setup: 'bandits.setup',
  evolve(own, e: FactionEvent) {
    const state = own as Own;
    const { type, path } = e as BanditsEvent;
    if (type === 'robs') return;
    state.paths = [...state.paths.filter((x) => x !== path), ...(type === 'lurks' ? [path] : [])];
  },
  redact: (e) => e,
  summary: (g, seat): BanditsSummary => ({ paths: [...pathsOf(g, seat)] }),
  frames: {
    'bandits.setup': {
      enter(c, f) {
        const { seat, by } = dataOf<SettingUp>(f);
        c.pop();
        c.push('bandits.place', 'next', { seat, by, left: 2 } satisfies Placing);
      },
    },
    'bandits.place': placing,
    'bandits.rob': robbery,
    'bandits.join': {
      enter(c, f) {
        const { seat, at } = dataOf<{ seat: Seat; at: ClearingId }>(f);
        c.pop();
        placeAmong(c, {
          by: seat,
          hireling: seat,
          group: ONE,
          among: [at],
          times: 1,
          may: true,
          prompt: 'Highway Bandits: place one of your warriors where you moved?',
        });
      },
    },
  },
  hooks: {
    onMoved(g, { seat }, m) {
      const path = robbedOn(g, seat, m);
      return m.to.at === 'clearing' && isEnemy(g, seat, m.actor) && path !== null
        ? [
            {
              because: m.actor,
              kind: 'bandits.rob',
              step: 'lose',
              data: {
                seat: m.actor,
                at: m.to.clearing,
                pieces: m.pieces,
                bandits: seat,
                path,
              } satisfies Robbed,
              label: 'The Highway Bandits rob whoever moved',
            },
          ]
        : [];
    },
    foretells(g, { seat }, who, { subject, from, to, ferry }) {
      if ((subject?.type !== 'warrior' && subject?.type !== 'pawn') || !isEnemy(g, seat, who)) return null;
      if (from?.at !== 'clearing' || to?.at !== 'clearing') return null;
      if (robbedOn(g, seat, { from, to, ...(ferry && { ferry }) }) === null) return null;
      const isRich = subject.type === 'pawn' && factionOf(g, subject.seat).keepsItems;
      if (subject.type === 'pawn' && !isRich) return null;
      return `There is a bandit on this path, so ${isRich ? 'one of your items is damaged' : 'one of the pieces that move is removed'}.`;
    },
  },
  controls: [
    {
      onMoved: (g, self, m) =>
        m.to.at === 'clearing' &&
        m.actor === self.seat &&
        robbedOn(g, ownSeat(self), m) !== null &&
        inSupply(g, self.seat, 'warrior') > 0
          ? [
              {
                because: self.seat,
                kind: 'bandits.join',
                step: 'place',
                data: { seat: self.seat, at: m.to.clearing },
                label: 'The Highway Bandits bring you a warrior',
              },
            ]
          : [],
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options: (g, self) =>
          freePaths(g, ownSeat(self)).length > 0 ? [start('place', 'place a bandit on a path')] : [],
        use(c, self) {
          const seat = ownSeat(self);
          c.push('bandits.place', 'next', { seat, by: seat, left: 1 } satisfies Placing);
        },
      },
    },
  ],
});

const roomFor = (g: Game, seat: Seat) =>
  inSupply(g, seat, 'warrior') > 0
    ? atController(g, seat).filter((at) => canPlace(g, seat, 'warrior', at))
    : [];
export const gangs = hireling({
  id: 'gangs',
  pieces: warriors(COUNT),
  whenHired: 'gangs.hired',
  frames: {
    'gangs.hired': {
      enter(c, f) {
        const { seat } = dataOf<Hired>(f);
        c.pop();
        if (placesWith(c, seat).length > 0) return;
        const prompt = 'Place a Bandit warrior in a clearing with your pieces.';
        placeAmong(c, { by: seat, hireling: seat, group: ONE, among: roomFor(c, seat), times: 1, prompt });
      },
    },
  },
  hooks: {
    forbidsBattle(g, { seat }, who, at) {
      const by = controllerIn(g, seat);
      return who === seat && by !== null && isPresent(g, at, by);
    },
  },
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options(g, self) {
          const seat = ownSeat(self);
          // A Vagabond has none (Law 9.2.2).
          const near =
            inSupply(g, self.seat, 'warrior') > 0
              ? placesWith(g, seat).filter((at) => canPlace(g, self.seat, 'warrior', at))
              : [];
          return [
            ...(near.length > 0 ? [start('join', 'place a warrior of yours at each Bandit')] : []),
            ...roomFor(g, seat).map((at) => ({
              id: `gather:${at}`,
              action: 'gather',
              label: 'place one more Bandit',
              subject: { type: 'warrior' as const, seat },
              from: { at: 'supply' as const, seat },
              to: inClearing(at),
            })),
          ];
        },
        use(c, self, o) {
          const seat = ownSeat(self);
          if (o.to?.at === 'clearing') placePieces(c, seat, 'warrior', o.to.clearing);
          else {
            const bandits = placesWith(c, seat).flatMap((at) =>
              Array.from({ length: warriorsAt(c, at, seat) }, () => at),
            );
            oneAtEach(c, self.seat, bandits, 'Place 1 of your warriors at each Bandit warrior.');
          }
        },
      },
    },
  ],
});
