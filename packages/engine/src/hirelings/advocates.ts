import type { Option } from '../core/decisions.ts';
import type { FrameHandler, Game } from '../core/module.ts';
import type { ClearingId, Seat, Suit } from '../core/types.ts';
import { type Hired, placeAmong, type SettingUp } from '../rules/hirelings.ts';
import { inClearing, placePieces, removePieces } from '../rules/pieces.ts';
import {
  canPlace,
  clearingsOf,
  controllerIn,
  enemiesOf,
  inSupply,
  mayChange,
  replaceableAt,
  suitsOf,
  warriorsAt,
} from '../rules/queries.ts';
import { atController, dataOf, hireling, ownSeat, placesWith, start, warriors } from './base.ts';

const LAW = '22.2';
const SUITS: Suit[] = ['fox', 'mouse', 'rabbit'];
const ONE = { warrior: 1 };

/** Law 21.23: both steps have to be possible, so a player without warriors to place replaces none. */
function swayed(g: Game, seat: Seat, at: ClearingId): Option[] {
  const by = controllerIn(g, seat);
  if (by === null || inSupply(g, by, 'warrior') === 0 || !canPlace(g, by, 'warrior', at)) return [];
  if (!mayChange(g, seat, at)) return [];
  return enemiesOf(g, seat).flatMap((target) =>
    replaceableAt(g, at, target).some((p) => p.kind === 'warrior')
      ? [
          {
            id: `replace:${at}:${target}`,
            action: 'replace',
            label: 'Replace a warrior of',
            subject: { type: 'warrior' as const, seat: target },
            from: inClearing(at),
            to: { at: 'supply' as const, seat: target },
            target,
          },
        ]
      : [],
  );
}

type Plea = { seat: Seat; left?: ClearingId[] };
const plead: FrameHandler = {
  enter(c, f) {
    const { seat, left } = dataOf<Plea>(f);
    if (f.step === 'suit') {
      return c.ask({
        seat,
        kind: 'advocates.suit',
        lawRef: LAW,
        prompt: 'Choose a suit. Where there are Advocates in its clearings, you replace an enemy warrior.',
        options: SUITS.map((suit) => ({
          id: suit,
          action: 'suit',
          label: `${suit.charAt(0).toUpperCase()}${suit.slice(1)} clearings`,
        })),
        unavailable: [],
      });
    }
    const open = (left ?? []).filter((x) => swayed(c, seat, x).length > 0);
    if (open.length === 0) {
      c.pop();
      return grow(c, seat);
    }
    // One clearing after another. Which ones matters if there are too few warriors for all of them (Law 1.5.4).
    const by = controllerIn(c, seat);
    const isShort = by !== null && inSupply(c, by, 'warrior') < open.length;
    const options = (isShort ? open : open.slice(0, 1)).flatMap((x) => swayed(c, seat, x));
    const [only] = options;
    if (only && options.length === 1) return replace(c, seat, left ?? [], only);
    c.ask({
      seat,
      kind: 'advocates.replace',
      lawRef: LAW,
      prompt: isShort
        ? 'You have too few warriors for all of these clearings. Choose which enemy warrior you replace next.'
        : 'Choose whose warrior you replace with one of yours.',
      options,
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o) {
    if (f.step !== 'suit') return replace(c, seat, dataOf<Plea>(f).left ?? [], o);
    const left = placesWith(c, seat).filter((at) => suitsOf(c, at).includes(o.id as Suit));
    c.goto('replace', { seat, left } satisfies Plea);
  },
};
type Ctx = Parameters<FrameHandler['enter']>[0];
function replace(c: Ctx, seat: Seat, left: ClearingId[], o: Option) {
  if (o.from?.at !== 'clearing' || o.target === undefined) throw new Error(`${o.id} replaces nobody`);
  const at = o.from.clearing;
  c.goto('replace', { seat, left: left.filter((x) => x !== at) } satisfies Plea);
  c.push('advocates.join', 'place', { seat, at } satisfies Join);
  removePieces(c, 'effect', [
    { seat: o.target, kind: 'warrior', name: 'warrior', count: 1, at, by: seat, replaced: true },
  ]);
}
type Join = { seat: Seat; at: ClearingId };
/** After whatever the removal has set off. */
const join: FrameHandler = {
  enter(c, f) {
    const { seat, at } = dataOf<Join>(f);
    const by = controllerIn(c, seat);
    c.pop();
    if (by !== null) placePieces(c, by, 'warrior', at);
  },
};
function grow(c: Ctx, seat: Seat) {
  const free = atController(c, seat).filter(
    (at) => warriorsAt(c, at, seat) === 0 && canPlace(c, seat, 'warrior', at),
  );
  placeAmong(c, {
    by: seat,
    hireling: seat,
    group: ONE,
    among: free.length > 0 ? free : clearingsOf(c),
    times: 1,
    prompt:
      free.length > 0
        ? 'Place an Advocate warrior in a clearing with your pieces, where there is none yet.'
        : 'Place an Advocate warrior in any clearing.',
  });
}

export const advocates = hireling({
  id: 'advocates',
  pieces: warriors(8),
  setup: 'advocates.setup',
  whenHired: 'advocates.hired',
  frames: {
    'advocates.setup': {
      enter(c, f) {
        const { seat, by } = dataOf<SettingUp>(f);
        const suit = SUITS.find((x) => x === f.step) ?? 'fox';
        const next = SUITS[SUITS.indexOf(suit) + 1];
        if (next) c.goto(next);
        else c.pop();
        placeAmong(c, {
          by,
          hireling: seat,
          group: { warrior: 2 },
          among: clearingsOf(c).filter((at) => suitsOf(c, at).includes(suit)),
          times: 1,
          lawRef: '19.6.3',
          prompt: `Place 2 Advocate warriors in a ${suit} clearing.`,
        });
      },
    },
    'advocates.hired': {
      enter(c, f) {
        const { seat } = dataOf<Hired>(f);
        c.pop();
        if (placesWith(c, seat).length > 0) return;
        const prompt = 'Place an Advocate warrior in any clearing.';
        placeAmong(c, { by: seat, hireling: seat, group: ONE, among: clearingsOf(c), times: 1, prompt });
      },
    },
    'advocates.plead': plead,
    'advocates.join': join,
  },
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options: () => [start('act', 'replace enemies, then place one')],
        use: (c, self) => c.push('advocates.plead', 'suit', { seat: ownSeat(self) } satisfies Plea),
      },
    },
  ],
});

type Message = { seat: Seat; at: ClearingId; count: number };
export const messengers = hireling({
  id: 'messengers',
  frames: {
    'messengers.join': {
      enter(c, f) {
        const { seat, at, count } = dataOf<Message>(f);
        c.pop();
        placeAmong(c, {
          by: seat,
          hireling: seat,
          group: ONE,
          among: [at],
          times: count,
          may: true,
          prompt: 'Bat Messengers: place a warrior with what you just placed?',
        });
      },
    },
  },
  controls: [
    {
      onPlaced: (g, { seat }, { seat: whose, kind, name, at, count }) =>
        whose === seat && kind !== 'warrior' && inSupply(g, seat, 'warrior') > 0
          ? [
              {
                because: seat,
                kind: 'messengers.join',
                step: 'place',
                data: { seat, at, count } satisfies Message,
                label: `Bat Messengers bring a warrior to the ${name}`,
              },
            ]
          : [],
    },
  ],
});
