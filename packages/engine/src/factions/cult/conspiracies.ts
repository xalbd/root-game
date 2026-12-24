import type { Option, Refused } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Json, PieceGroup, Seat, Suit } from '../../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../../rules/actions.ts';
import { seatOf } from '../../rules/hooks.ts';
import { inClearing, placePieces, removePieces } from '../../rules/pieces.ts';
import {
  clearingsOf,
  enemiesOf,
  inSupply,
  replaceableAt,
  suitsOf,
  whatForbidsPlacing,
} from '../../rules/queries.ts';
import { because, refusedMoves } from '../../rules/refusals.ts';
import { type Choices, orElse, together, unavailable } from '../choices.ts';
import { gardenName } from './board.ts';
import { ownOf } from './state.ts';

/** Law 10.4.3. The Hated Outcast makes each of them one cheaper. */
const COST = { crusade: 2, convert: 2, sanctify: 3 };
type Conspiracy = keyof typeof COST;
export const costOf = (g: Game, seat: Seat, what: Conspiracy): number =>
  COST[what] - (ownOf(g, seat).hated ? 1 : 0);
export const acolytesOf = (g: Game, seat: Seat): number => seatOf(g, seat).boxed;

const isOutcast = (g: Game, seat: Seat, at: ClearingId): boolean => {
  const { outcast } = ownOf(g, seat);
  return outcast !== null && suitsOf(g, at).includes(outcast);
};
const canPay = (g: Game, seat: Seat, what: Conspiracy) => acolytesOf(g, seat) >= costOf(g, seat, what);

export function conspiracies(g: Game, seat: Seat): Choices {
  const tooFew = (action: string, what: Conspiracy, lawRef: string) =>
    unavailable(
      action,
      `It costs ${costOf(g, seat, what)} acolytes, and you have ${acolytesOf(g, seat)}.`,
      lawRef,
    );
  const outcast = ownOf(g, seat).outcast;
  const here = (at: ClearingId) => isOutcast(g, seat, at);
  const law = { crusade: '10.4.3.1', convert: '10.4.3.2', sanctify: '10.4.3.3' };
  return together([
    ...(canPay(g, seat, 'crusade')
      ? [
          orElse(battleOptions(g, seat, here), () =>
            unavailable('battle', `You share no ${outcast} clearing with an enemy.`, law.crusade),
          ),
          orElse(moveOptions(g, seat, here), () =>
            unavailable('move', `You can't move out of any ${outcast} clearing.`, law.crusade),
          ),
        ]
      : [tooFew('battle', 'crusade', law.crusade), tooFew('move', 'crusade', law.crusade)]),
    canPay(g, seat, 'convert')
      ? orElse(replacements(g, seat, 'convert'), () =>
          unavailable('convert', `There is no enemy warrior in a ${outcast} clearing.`, law.convert),
        )
      : tooFew('convert', 'convert', law.convert),
    canPay(g, seat, 'sanctify')
      ? orElse(replacements(g, seat, 'sanctify'), () =>
          unavailable(
            'sanctify',
            inSupply(g, seat, gardenName(outcast as Suit)) === 0
              ? `All your ${outcast} gardens are on the map.`
              : `There is no enemy building in a ${outcast} clearing.`,
            law.sanctify,
          ),
        )
      : tooFew('sanctify', 'sanctify', law.sanctify),
  ]);
}

/** Why a move can't start elsewhere. */
export const refusedConspiracies = (g: Game, seat: Seat): Refused[] =>
  canPay(g, seat, 'crusade')
    ? refusedMoves(g, seat, (at) =>
        isOutcast(g, seat, at)
          ? null
          : because('A crusade starts in a clearing of the Outcast suit.', '10.4.3.1'),
      )
    : [];

/** Law 10.4.3.2 and 10.4.3.3. Both steps have to be possible (21.23). */
function replacements(g: Game, seat: Seat, what: 'convert' | 'sanctify'): Option[] {
  const kind = what === 'convert' ? 'warrior' : 'building';
  const { outcast } = ownOf(g, seat);
  if (what === 'sanctify' && inSupply(g, seat, gardenName(outcast as Suit)) === 0) return [];
  return clearingsOf(g)
    .filter((at) => isOutcast(g, seat, at) && whatForbidsPlacing(g, seat, at) === null)
    .flatMap((at) =>
      enemiesOf(g, seat).flatMap((target) =>
        replaceableAt(g, at, target)
          .filter((p) => p.kind === kind)
          .map(
            (p): Option => ({
              id: `${what}:${at}:${target}:${p.name}`,
              action: what,
              label: what === 'convert' ? 'Convert' : 'Sanctify',
              subject:
                p.kind === 'warrior'
                  ? { type: 'warrior', seat: target }
                  : { type: 'piece', seat: target, kind: p.kind, name: p.name },
              from: inClearing(at),
              to: inClearing(at),
              target,
              ...(what === 'sanctify' && { points: 1 }),
            }),
          ),
      ),
    );
}

const spend = (c: Ctx, seat: Seat, what: Conspiracy) =>
  c.emit({ type: 'warriorsBoxed', seat, count: -costOf(c, seat, what) });

type Replacement = { seat: Seat; at: ClearingId; name: string };

/** Carry out a choice from `conspiracies`. */
export function takeConspiracy(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  if (o.action === 'battle' || o.action === 'move') {
    c.emit({ type: 'named', seat, name: 'Crusade' });
    spend(c, seat, 'crusade');
    if (o.action === 'battle') return takeBattle(c, seat, o);
    if (o.to?.at !== 'clearing') throw new Error(`${o.id} goes nowhere`);
    c.push('cult.crusade', 'battle', { at: o.to.clearing });
    return takeMove(c, seat, o, param);
  }
  const what = o.action === 'convert' ? 'convert' : 'sanctify';
  if (o.to?.at !== 'clearing' || o.target === undefined) throw new Error(`${o.id} has no target`);
  const at = o.to.clearing;
  const lost: PieceGroup =
    o.subject?.type === 'piece'
      ? { seat: o.target, kind: 'building', name: o.subject.name, count: 1 }
      : { seat: o.target, kind: 'warrior', name: 'warrior', count: 1 };
  c.emit({ type: 'named', seat, name: what === 'convert' ? 'Convert' : 'Sanctify' });
  spend(c, seat, what);
  const name = what === 'convert' ? 'warrior' : gardenName(ownOf(c, seat).outcast as Suit);
  c.push('cult.replace', 'place', { seat, at, name } satisfies Replacement);
  removePieces(c, 'effect', [{ ...lost, at, by: seat, replaced: true }]);
}

/** The second half, once everything that the removal set off is done. */
export const replace: FrameHandler = {
  enter(c, f) {
    const { seat, at, name } = f.data as Replacement;
    c.pop();
    placePieces(c, seat, name, at);
  },
};

/** Law 10.4.3.1: after the move, a battle where it ended. */
export const crusade: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const { at } = f.data as { at: ClearingId };
    const options = battleOptions(c, seat, (x) => x === at);
    if (options.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'cult.crusade',
      lawRef: '10.4.3.1',
      prompt: 'Battle where your warriors arrived?',
      options: [...options, { id: 'done', action: 'done', label: "Don't battle" }],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    c.pop();
    if (o.action === 'battle') takeBattle(c, seat, o);
  },
};
