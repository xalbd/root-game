import { getCard } from '../content/index.ts';
import type { Option } from '../core/decisions.ts';
import type { FrameHandler, Game, HitTarget } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../rules/actions.ts';
import { discard } from '../rules/cards.ts';
import { type Hired, placeAmong, type SettingUp } from '../rules/hirelings.ts';
import { assign, targetKey } from '../rules/hits.ts';
import { inClearing, removePieces } from '../rules/pieces.ts';
import {
  adjacentTo,
  canPlace,
  clearingsOf,
  enemiesOf,
  handOf,
  inSupply,
  mayChange,
  placeName,
  removableAt,
  warriorsAt,
} from '../rules/queries.ts';
import { dataOf, hireling, ownSeat, placesWith, start, warriors } from './base.ts';

const LAW = '22.2';
const two = (g: Game, by: Seat, seat: Seat) => ({
  by,
  hireling: seat,
  group: { warrior: 1 },
  among: clearingsOf(g),
  times: 2,
  prompt: 'Place 2 Bearer warriors, in the same clearing or in two.',
});

/** Warriors first, whoever's they are. */
const targets = (g: Game, seat: Seat, at: ClearingId): HitTarget[][] => {
  const all = mayChange(g, seat, at)
    ? enemiesOf(g, seat).flatMap((x) =>
        removableAt(g, at, x).map((p): HitTarget => ({ type: 'piece', ...p })),
      )
    : [];
  const isWarrior = (t: HitTarget) => t.type === 'piece' && t.kind === 'warrior';
  return [all.filter(isWarrior), all.filter((t) => !isWarrior(t))];
};

type Burn = { seat: Seat; left: ClearingId[] };
const burn: FrameHandler = {
  enter(c, f) {
    const { seat, left } = dataOf<Burn>(f);
    const [at] = left;
    if (at === undefined) {
      c.pop();
      const near = placesWith(c, seat).flatMap((x) => [x, ...adjacentTo(c, x)]);
      if (inSupply(c, seat, 'warrior') === 0) return;
      const open = [...new Set(near)].filter((x) => canPlace(c, seat, 'warrior', x));
      return placeAmong(
        c,
        open.length === 0
          ? two(c, seat, seat)
          : {
              ...two(c, seat, seat),
              among: open,
              times: 1,
              prompt: 'Place a Bearer warrior where one is, or next to it.',
            },
      );
    }
    const { fixed, choice } = assign(targets(c, seat, at), warriorsAt(c, at, seat));
    if (!choice) return remove(c, dataOf<Burn>(f), fixed);
    c.ask({
      seat,
      kind: 'bearers.burn',
      lawRef: LAW,
      prompt: `Choose ${choice.total === 1 ? 'an enemy piece' : `${choice.total} enemy pieces`} to remove in ${placeName(c, at)}.`,
      options: [{ id: 'burn', action: 'burn', label: 'Remove', from: inClearing(at), param: choice }],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, _o, param) {
    const data = dataOf<Burn>(f);
    const [at = ''] = data.left;
    const { fixed } = assign(targets(c, seat, at), warriorsAt(c, at, seat));
    remove(c, data, { ...fixed, ...(param as Record<string, number>) });
  },
};
function remove(c: Parameters<typeof removePieces>[0], { seat, left }: Burn, taken: Record<string, number>) {
  const [at = '', ...later] = left;
  const pieces = targets(c, seat, at)
    .flat()
    .flatMap((t) => {
      const count = taken[targetKey(t)] ?? 0;
      return t.type === 'piece' && count > 0
        ? [{ seat: t.seat, kind: t.kind, name: t.name, count, at, by: seat }]
        : [];
    });
  c.goto('next', { seat, left: later } satisfies Burn);
  if (pieces.length === 0) return;
  c.emit({ type: 'named', seat, name: 'Flame Bearers' });
  removePieces(c, 'effect', pieces);
}

export const bearers = hireling({
  id: 'bearers',
  pieces: warriors(6),
  setup: 'bearers.setup',
  whenHired: 'bearers.hired',
  frames: {
    'bearers.setup': {
      enter(c, f) {
        const { seat, by } = dataOf<SettingUp>(f);
        c.pop();
        placeAmong(c, { ...two(c, by, seat), lawRef: '19.6.3' });
      },
    },
    'bearers.hired': {
      enter(c, f) {
        const { seat } = dataOf<Hired>(f);
        c.pop();
        if (placesWith(c, seat).length === 0) placeAmong(c, two(c, seat, seat));
      },
    },
    'bearers.burn': burn,
  },
  controls: [
    {
      phaseAction: {
        phase: 'birdsong',
        at: 'start',
        must: true,
        options: () => [start('burn', 'remove enemy pieces, then place a warrior')],
        use(c, self) {
          const seat = ownSeat(self);
          c.push('bearers.burn', 'next', { seat, left: placesWith(c, seat) } satisfies Burn);
        },
      },
    },
  ],
});

type Deal = { seat: Seat; card: string };
const deal: FrameHandler = {
  enter(c, f) {
    const { seat, card } = dataOf<Deal>(f);
    const isMove = f.step === 'move';
    c.ask({
      seat,
      kind: 'smugglers.act',
      lawRef: LAW,
      prompt: `Discard ${getCard(card).name} to ${isMove ? 'move' : 'battle'}?`,
      options: [
        ...(isMove ? moveOptions(c, seat) : battleOptions(c, seat)),
        { id: 'back', action: 'back', label: 'Do something else' },
      ],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o, param) {
    c.pop();
    if (o.action === 'back') return;
    if (f.step === 'move') takeMove(c, seat, o, param);
    else takeBattle(c, seat, o);
    discard(c, seat, dataOf<Deal>(f).card);
  },
};
export const smugglers = hireling({
  id: 'smugglers',
  frames: { 'smugglers.act': deal },
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'menu',
        repeats: true,
        options(g, { seat }) {
          const cards = handOf(g, seat).filter((card) => getCard(card).kind === 'item');
          if (cards.length === 0) return [];
          const ways = [
            ...(moveOptions(g, seat).length > 0 ? (['move'] as const) : []),
            ...(battleOptions(g, seat).length > 0 ? (['battle'] as const) : []),
          ];
          return cards.flatMap((card) =>
            ways.map(
              (way): Option => ({
                id: `${way}:${card}`,
                action: way,
                label: `discard to ${way}`,
                subject: { type: 'card', card },
                from: { at: 'hand', seat },
                to: { at: 'discard' },
                note: way,
              }),
            ),
          );
        },
        use(c, { seat }, o) {
          if (o.subject?.type !== 'card') throw new Error(`${o.id} has no card`);
          c.push('smugglers.act', o.id.startsWith('move:') ? 'move' : 'battle', {
            seat,
            card: o.subject.card,
          } satisfies Deal);
        },
      },
    },
  ],
});
