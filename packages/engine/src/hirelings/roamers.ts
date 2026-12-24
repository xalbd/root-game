import { getCard } from '../content/index.ts';
import type { Crafter, FrameHandler, Game } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { battleOptions } from '../rules/actions.ts';
import { discard, drawInto } from '../rules/cards.ts';
import { craftCard, craftOptions } from '../rules/craft.ts';
import { type Hired, placeAmong, type SettingUp } from '../rules/hirelings.ts';
import { seatOf } from '../rules/hooks.ts';
import { inClearing, placePieces } from '../rules/pieces.ts';
import {
  canPlace,
  clearingsOf,
  controllerIn,
  handOf,
  inSupply,
  mayChange,
  riverside,
  suitsOf,
  tokensAt,
} from '../rules/queries.ts';
import { dataOf, hireling, ownSeat, start, warriors } from './base.ts';
import { battleInEach } from './frames.ts';

const LAW = '22.2';
const LILYPAD = 'lilypad';
const SETTLE = { warrior: 2, [LILYPAD]: 1 };
const lilypads = (g: Game, seat: Seat) => clearingsOf(g).filter((at) => tokensAt(g, at, seat, LILYPAD) > 0);
const crafters = (g: Game, seat: Seat): Crafter[] =>
  lilypads(g, seat)
    .filter((at) => mayChange(g, seat, at))
    .map((at) => ({ id: `${LILYPAD}:${at}:0`, suits: suitsOf(g, at), at }))
    .filter((x) => !g.s.turn.activated.includes(x.id));

type River = { seat: Seat };
const act: FrameHandler = {
  enter(c, f) {
    const { seat } = dataOf<River>(f);
    const by = controllerIn(c, seat);
    if (f.step === 'craft') {
      const ready = crafters(c, seat);
      if (by === null || ready.length === 0 || handOf(c, by).length === 0) return c.goto('choose');
      const { options, unavailable } = craftOptions(c, by, ready);
      if (options.length === 0) return c.goto('choose');
      return c.ask({
        seat,
        kind: 'roamers.craft',
        lawRef: LAW,
        prompt: 'River Roamers: craft with their lilypads. After that, they battle or place more of them.',
        options: [...options, { id: 'done', action: 'done', label: 'Craft no more with them' }],
        unavailable,
      });
    }
    const canFight = battleOptions(c, seat, (at) => lilypads(c, seat).includes(at)).length > 0;
    const places = riverside(c).filter(
      (at) => canPlace(c, seat, 'warrior', at) && (inSupply(c, seat, 'warrior') > 0 || lacks(c, seat, at)),
    );
    if (!canFight && places.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'roamers.act',
      lawRef: LAW,
      prompt: 'Battle at each lilypad, or place 2 Roamer warriors in a river clearing, with a lilypad?',
      options: [
        ...(canFight ? [start('battle', 'Battle at each lilypad')] : []),
        ...places.map((at) => ({
          id: `settle:${at}`,
          action: 'settle',
          label: lacks(c, seat, at) ? 'Place 2 warriors and a lilypad here' : 'Place 2 warriors here',
          subject: { type: 'warrior' as const, seat },
          from: { at: 'supply' as const, seat },
          to: inClearing(at),
        })),
      ],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o) {
    if (f.step === 'craft') {
      const by = controllerIn(c, seat);
      if (o.action === 'craft' && by !== null) craftCard(c, by, o, crafters(c, seat));
      else c.goto('choose');
      return;
    }
    c.pop();
    if (o.to?.at !== 'clearing') return battleInEach(c, seat, lilypads(c, seat));
    settle(c, seat, o.to.clearing);
  },
};
const lacks = (g: Game, seat: Seat, at: ClearingId) =>
  tokensAt(g, at, seat, LILYPAD) === 0 && inSupply(g, seat, LILYPAD) > 0;
function settle(c: Parameters<FrameHandler['enter']>[0], seat: Seat, at: ClearingId) {
  const isNew = lacks(c, seat, at);
  placePieces(c, seat, 'warrior', at, 2);
  if (isNew) placePieces(c, seat, LILYPAD, at);
}

export const roamers = hireling({
  id: 'roamers',
  pieces: { ...warriors(10), [LILYPAD]: { kind: 'token', count: 5 } },
  setup: 'roamers.setup',
  whenHired: 'roamers.hired',
  frames: {
    'roamers.setup': {
      enter(c, f) {
        const { seat, by } = dataOf<SettingUp>(f);
        c.pop();
        const prompt = 'Place 2 Roamer warriors and a lilypad in a river clearing.';
        const lawRef = '19.6.3';
        placeAmong(c, { by, hireling: seat, group: SETTLE, among: riverside(c), times: 1, lawRef, prompt });
      },
    },
    'roamers.hired': {
      enter(c, f) {
        const { seat } = dataOf<Hired>(f);
        c.pop();
        if (lilypads(c, seat).length > 0) return;
        const prompt = 'Place 2 Roamer warriors and a lilypad in a river clearing.';
        placeAmong(c, { by: seat, hireling: seat, group: SETTLE, among: riverside(c), times: 1, prompt });
      },
    },
    'roamers.act': act,
  },
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options: (g) =>
          riverside(g).length > 0 ? [start('act', 'craft, then battle or place more of them')] : [],
        use: (c, self) => c.push('roamers.act', 'craft', { seat: ownSeat(self) } satisfies River),
      },
    },
  ],
});

const PILE = 'wares';
const wares = (g: Game, seat: Seat) => seatOf(g, seat).piles[PILE] ?? [];
type Wares = { seat: Seat };
export const tinkers = hireling({
  id: 'tinkers',
  piles: { [PILE]: 'all' },
  frames: {
    'tinkers.draw': {
      enter(c, f) {
        const { seat } = dataOf<Wares>(f);
        c.pop();
        drawInto(c, { zone: 'pile', seat, pile: PILE });
      },
    },
    'tinkers.pack': {
      enter(c, f) {
        const { seat } = dataOf<Wares>(f);
        const by = controllerIn(c, seat);
        c.pop();
        if (by !== null)
          for (const card of wares(c, seat)) discard(c, by, card, { zone: 'pile', seat, pile: PILE });
      },
    },
  },
  controls: [
    {
      onTurnStart: (_g, self, who) =>
        who === self.seat
          ? [
              {
                because: self.seat,
                kind: 'tinkers.draw',
                step: 'draw',
                data: { seat: ownSeat(self) } satisfies Wares,
                label: 'The Frog Tinkers turn up a card',
                independent: true,
              },
            ]
          : [],
      onPhaseEnd: (g, self, phase) =>
        phase === 'evening' && wares(g, ownSeat(self)).length > 0
          ? [
              {
                because: self.seat,
                kind: 'tinkers.pack',
                step: 'discard',
                data: { seat: ownSeat(self) } satisfies Wares,
                label: 'The card of the Frog Tinkers is discarded',
                independent: true,
              },
            ]
          : [],
      extraCrafters: (g, self) =>
        wares(g, ownSeat(self)).map((card): Crafter => {
          const { suit } = getCard(card);
          const suits: Crafter['suits'] = suit === 'bird' ? ['fox', 'rabbit', 'mouse'] : [suit];
          return { id: `tinkers:${card}`, suits, name: "the Frog Tinkers' card" };
        }),
      useCrafter(c, self, id) {
        const seat = ownSeat(self);
        discard(c, self.seat, id.slice('tinkers:'.length), { zone: 'pile', seat, pile: PILE });
      },
    },
  ],
});
