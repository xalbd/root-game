import { getHireling } from '../content/hirelings.ts';
import type { Option } from '../core/decisions.ts';
import type { Ctx, FrameHandler, Handlers } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../rules/actions.ts';
import { placeAmong } from '../rules/hirelings.ts';
import { seatOf } from '../rules/hooks.ts';
import { placePieces } from '../rules/pieces.ts';
import { canPlace, inSupply } from '../rules/queries.ts';
import { dataOf } from './base.ts';

/* What several hirelings do. The hireling itself is asked, so whoever controls it answers. */

const LAW = '22.2';
const DONE = (label: string): Option => ({ id: 'done', action: 'done', label });

const nameOf = (c: Ctx, seat: Seat) => getHireling(seatOf(c, seat).faction).name;

type Battles = {
  seat: Seat;
  /** Where it still has to battle, or may. */
  places: ClearingId[];
  may: boolean;
};
/** One battle in each of these clearings, in any order. */
export const battleInEach = (c: Ctx, seat: Seat, places: ClearingId[], may = false) =>
  c.push('hirelings.battles', 'next', { seat, places, may } satisfies Battles);
const battles: FrameHandler = {
  enter(c, f) {
    const { seat, places, may } = dataOf<Battles>(f);
    const options = battleOptions(c, seat, (at) => places.includes(at));
    if (options.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'hirelings.battle',
      lawRef: LAW,
      prompt: may
        ? `Battle with the ${nameOf(c, seat)}?`
        : `The ${nameOf(c, seat)} must battle${places.length > 1 ? ' in each clearing with one of them' : ''}.`,
      options: [...options, ...(may ? [DONE('No more battles')] : [])],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o) {
    const data = dataOf<Battles>(f);
    if (o.to?.at !== 'clearing') return c.pop();
    const { clearing } = o.to;
    c.goto('next', { ...data, places: data.places.filter((at) => at !== clearing) } satisfies Battles);
    takeBattle(c, seat, o);
  },
};

type March = { seat: Seat };
/** You may move, and then you may battle. */
export const moveThenBattle = (c: Ctx, seat: Seat) =>
  c.push('hirelings.march', 'move', { seat } satisfies March);
const march: FrameHandler = {
  enter(c, f) {
    const { seat } = dataOf<March>(f);
    const isMove = f.step === 'move';
    const options = isMove ? moveOptions(c, seat) : f.step === 'battle' ? battleOptions(c, seat) : [];
    if (options.length === 0) return isMove ? c.goto('battle') : c.pop();
    c.ask({
      seat,
      kind: isMove ? 'hirelings.move' : 'hirelings.battle',
      lawRef: LAW,
      prompt: isMove
        ? `Move with the ${nameOf(c, seat)}? Then they may battle.`
        : `Battle with the ${nameOf(c, seat)}?`,
      options: [...options, DONE(isMove ? "Don't move" : "Don't battle")],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o, param) {
    const isMove = f.step === 'move';
    c.goto(isMove ? 'battle' : 'over');
    if (o.action === 'done') return;
    if (isMove) takeMove(c, seat, o, param);
    else takeBattle(c, seat, o);
  },
};

/** A warrior in each of these, or several in one that is named more than once. If there are too few, whoever controls them says where they go (Law 1.5.4). */
export function oneAtEach(c: Ctx, seat: Seat, at: ClearingId[], prompt: string) {
  const among = at.filter((x) => canPlace(c, seat, 'warrior', x));
  if (inSupply(c, seat, 'warrior') >= among.length) {
    for (const x of among) placePieces(c, seat, 'warrior', x);
    return;
  }
  const times = among.length;
  placeAmong(c, { by: seat, hireling: seat, group: { warrior: 1 }, among, times, apart: true, prompt });
}

export const shared: Handlers = { 'hirelings.battles': battles, 'hirelings.march': march };
