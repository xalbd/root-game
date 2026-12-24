import type { FrameHandler, Game, Hooks } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import type { Hired, SettingUp } from '../rules/hirelings.ts';
import { inClearing, movePieces, removePieces } from '../rules/pieces.ts';
import {
  clearingsOf,
  controllerIn,
  isEnemy,
  isScorched,
  mayChange,
  removableAt,
  stepsFrom,
  whatForbidsLeaving,
} from '../rules/queries.ts';
import { atController, dataOf, hireling, ownSeat, pawn, start, whereIs } from './base.ts';

const LAW = '22.2';
const placeIn = (seat: Seat, among: ClearingId[]) =>
  among.map((at) => ({
    id: `place:${at}`,
    action: 'place',
    label: 'Place here',
    subject: { type: 'pawn' as const, seat },
    from: { at: 'supply' as const, seat },
    to: inClearing(at),
  }));

/** For the setup of one, and when the other is hired. */
const arrive: FrameHandler = {
  enter(c, f) {
    const { by, seat } = dataOf<Partial<SettingUp> & { seat: Seat }>(f);
    const among = by !== undefined ? clearingsOf(c) : whereIs(c, seat) ? [] : atController(c, seat);
    if (among.length === 0) return c.pop();
    c.ask({
      seat: by ?? seat,
      kind: 'hirelings.place',
      lawRef: by !== undefined ? '19.6.3' : LAW,
      prompt:
        by !== undefined
          ? 'Place the Protector in any clearing.'
          : 'Place the Protector in a clearing with your pieces.',
      options: placeIn(seat, among),
      unavailable: [],
    });
  },
  answer(c, f, _d, o) {
    c.pop();
    if (o.to?.at === 'clearing') c.emit({ type: 'pawnPlaced', seat: dataOf<Hired>(f).seat, at: o.to });
  },
};

type Walk = { seat: Seat; strikes: boolean };
const walk: FrameHandler = {
  enter(c, f) {
    const { seat, strikes } = dataOf<Walk>(f);
    const at = whereIs(c, seat);
    if (at === undefined) return c.pop();
    if (f.step === 'strike') {
      c.pop();
      if (strikes) strike(c, seat, at);
      return;
    }
    const ways = whatForbidsLeaving(c, seat, at)
      ? []
      : stepsFrom(c, at, seat).filter((to) => !isScorched(c, to));
    if (ways.length === 0) return c.goto('strike');
    c.ask({
      seat,
      kind: 'hirelings.move',
      lawRef: LAW,
      prompt: strikes
        ? 'Move the Protector. Then it removes a warrior of every player there, even yours.'
        : 'Move the Protector. Nobody can battle or remove your pieces where it stands.',
      options: ways.map((to) => ({
        id: `walk:${to}`,
        action: 'walk',
        label: 'Move the Protector',
        subject: { type: 'pawn', seat },
        from: inClearing(at),
        to: inClearing(to),
      })),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.from?.at !== 'clearing' || o.to?.at !== 'clearing') throw new Error(`${o.id} is not a move`);
    c.goto('strike');
    movePieces(c, { actor: seat, from: o.from, to: o.to, pieces: [{ seat, kind: 'pawn', count: 1 }] });
  },
};
/** One without a name, if there is one (our ruling). */
function strike(c: Parameters<typeof removePieces>[0], seat: Seat, at: ClearingId) {
  if (!mayChange(c, seat, at)) return;
  const pieces = [...c.s.seats.keys()].flatMap((x) => {
    const warrior = removableAt(c, at, x).find((p) => p.kind === 'warrior');
    return warrior ? [{ ...warrior, count: 1, at, by: seat }] : [];
  });
  if (pieces.length === 0) return;
  c.emit({ type: 'named', seat, name: 'Furious Protector' });
  removePieces(c, 'effect', pieces);
}

const isAt = (g: Game, seat: Seat, at: ClearingId) => whereIs(g, seat) === at;
const walks = (strikes: boolean): Hooks => ({
  phaseAction: {
    phase: 'birdsong',
    at: 'start',
    must: true,
    options: (g, self) => (whereIs(g, ownSeat(self)) === undefined ? [] : [start('walk', 'move')]),
    use: (c, self) => c.push('protector.walk', 'move', { seat: ownSeat(self), strikes } satisfies Walk),
  },
});

export const protector = hireling({
  id: 'protector',
  pieces: pawn,
  setup: 'protector.arrive',
  frames: { 'protector.arrive': arrive, 'protector.walk': walk },
  hooks: {
    forbidsBattle: (_g, { seat }, who) => who === seat,
    forbidsPlacing: (g, { seat }, who, at) =>
      isAt(g, seat, at) && isEnemy(g, seat, who) ? { name: 'The Furious Protector', lawRef: LAW } : null,
  },
  controls: [walks(true)],
});

export const stoic = hireling({
  id: 'stoic',
  pieces: pawn,
  whenHired: 'protector.arrive',
  frames: { 'protector.arrive': arrive, 'protector.walk': walk },
  hooks: {
    forbidsBattle: (g, { seat }, who, at) =>
      who === seat || (who === controllerIn(g, seat) && isAt(g, seat, at)),
    shelters: (g, { seat }, who, at) => who === controllerIn(g, seat) && isAt(g, seat, at),
  },
  controls: [walks(false)],
});
