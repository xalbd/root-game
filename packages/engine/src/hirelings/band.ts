import type { Option } from '../core/decisions.ts';
import type { FrameHandler, Game, Hooks } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { type Hired, placeAmong, type SettingUp } from '../rules/hirelings.ts';
import { inClearing, movePieces } from '../rules/pieces.ts';
import {
  adjacentTo,
  canPlace,
  clearingsOf,
  inSupply,
  isEnemy,
  mayMove,
  replaceableAt,
  warriorsAt,
} from '../rules/queries.ts';
import { atController, dataOf, hireling, ownSeat, placesWith, start, warriors } from './base.ts';

const COUNT = 5;
const ONE = { warrior: 1 };

/** Our ruling: whoever has moved any piece in this turn moves none out. */
const enchants: Hooks = {
  forbidsLeaving: (g, { seat }, who, at) =>
    warriorsAt(g, at, seat) > 0 && isEnemy(g, seat, who) && g.s.turn.arrived?.includes(`${who}:${at}`)
      ? { name: 'The Band', lawRef: '22.2' }
      : null,
};
const roomFor = (g: Game, seat: Seat) =>
  inSupply(g, seat, 'warrior') > 0 ? clearingsOf(g).filter((at) => canPlace(g, seat, 'warrior', at)) : [];

type Concert = { seat: Seat; at: ClearingId; left: ClearingId[] };
/** One warrior out of each clearing next to it. Like anyone who is forced, they must be able to move (1.5.5). */
function crowd(g: Game, { at, left }: Concert): Option[] {
  return left.flatMap((from) =>
    [...g.s.seats.keys()].flatMap((owner) =>
      replaceableAt(g, from, owner).some((p) => p.kind === 'warrior') && mayMove(g, owner, from, at)
        ? [
            {
              id: `draw:${from}:${owner}`,
              action: 'draw',
              label: 'Move 1 warrior of',
              subject: { type: 'warrior' as const, seat: owner },
              from: inClearing(from),
              to: inClearing(at),
              target: owner,
            },
          ]
        : [],
    ),
  );
}
const concert: FrameHandler = {
  enter(c, f) {
    const data = dataOf<Concert>(f);
    const { seat } = data;
    if (f.step === 'play') {
      const options = crowd(c, data);
      if (options.length === 0) return c.goto('grow');
      return c.ask({
        seat,
        kind: 'band.draw',
        lawRef: '22.2',
        prompt: 'The Band plays. Move a warrior of anyone here, one from each clearing next to it?',
        options: [...options, { id: 'done', action: 'done', label: 'No more' }],
        unavailable: [],
      });
    }
    c.pop();
    placeAmong(c, {
      by: seat,
      hireling: seat,
      group: ONE,
      among: roomFor(c, seat),
      times: 1,
      may: true,
      prompt: 'Place a Band warrior?',
    });
  },
  answer(c, f, { seat }, o) {
    const data = dataOf<Concert>(f);
    if (o.from?.at !== 'clearing' || o.to?.at !== 'clearing' || o.target === undefined) return c.goto('grow');
    const { clearing } = o.from;
    c.goto('play', { ...data, left: data.left.filter((x) => x !== clearing) } satisfies Concert);
    movePieces(c, {
      actor: seat,
      from: o.from,
      to: o.to,
      pieces: [{ seat: o.target, kind: 'warrior', count: 1 }],
    });
  },
};

export const band = hireling({
  id: 'band',
  pieces: warriors(COUNT),
  setup: 'band.setup',
  whenHired: 'band.hired',
  frames: {
    'band.setup': {
      enter(c, f) {
        const { seat, by } = dataOf<SettingUp>(f);
        c.pop();
        placeAmong(c, {
          by,
          hireling: seat,
          group: ONE,
          among: clearingsOf(c),
          times: 2,
          apart: true,
          lawRef: '19.6.3',
          prompt: 'Place 2 Band warriors, each in a different clearing.',
        });
      },
    },
    'band.hired': {
      enter(c, f) {
        const { seat } = dataOf<Hired>(f);
        c.pop();
        if (placesWith(c, seat).length > 0) return;
        const prompt = 'Place a Band warrior in a clearing with your pieces.';
        placeAmong(c, {
          by: seat,
          hireling: seat,
          group: ONE,
          among: atController(c, seat),
          times: 1,
          prompt,
        });
      },
    },
    'band.concert': concert,
  },
  hooks: enchants,
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options(g, self) {
          const seat = ownSeat(self);
          const places = placesWith(g, seat);
          if (places.length === 0)
            return roomFor(g, seat).length > 0 ? [start('grow', 'place a Band warrior')] : [];
          return places.map((at) => ({
            ...start(`play:${at}`, 'play here'),
            action: 'play',
            to: inClearing(at),
          }));
        },
        use(c, self, o) {
          const seat = ownSeat(self);
          const at = o.to?.at === 'clearing' ? o.to.clearing : '';
          const data: Concert = { seat, at, left: at ? adjacentTo(c, at) : [] };
          c.push('band.concert', at ? 'play' : 'grow', data);
        },
      },
    },
  ],
});

export const streetBand = hireling({
  id: 'streetband',
  pieces: warriors(COUNT),
  hooks: enchants,
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options: (g, self) =>
          roomFor(g, ownSeat(self)).length > 0 ? [start('grow', 'place a Band warrior')] : [],
        use(c, self) {
          const seat = ownSeat(self);
          const prompt = 'Place a Band warrior in any clearing.';
          placeAmong(c, { by: seat, hireling: seat, group: ONE, among: roomFor(c, seat), times: 1, prompt });
        },
      },
    },
  ],
});
