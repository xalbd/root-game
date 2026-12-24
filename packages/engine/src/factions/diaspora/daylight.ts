import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Json, Seat } from '../../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../../rules/actions.ts';
import { discardAtRandom } from '../../rules/cards.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { clearingsOf, doesRule, handOf, placeName, riverside, warriorsAt } from '../../rules/queries.ts';
import { because, cannotPlace, refusedMoves, refusedPlaces } from '../../rules/refusals.ts';
import { type Choices, orElse, together, unavailable } from '../choices.ts';
import { hasEnclave, PEACEFUL } from './board.ts';
import { atMilitant, enclave, militantOptions, takeMilitant } from './enclaves.ts';

const LAW = { day: '16.5', settle: '16.5.1', provoke: '16.5.2' };
const ACTIONS = 3;
/** `settling` is a Settle that has begun with a move: where to, and where from so far. */
type Day = { left: number; settling?: { to: ClearingId; from: ClearingId[] } };

/** Law 16.5. */
export const daylight: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') return c.goto('act', { left: ACTIONS } satisfies Day);
    if (f.step === 'penalty') {
      // 16.5.2, once the warriors are there.
      const { left } = f.data as Day;
      c.goto('act', { left } satisfies Day);
      return discardAtRandom(c, seat);
    }
    const day = f.data as Day;
    return day.settling ? settleOn(c, seat, day, day.settling) : askForAction(c, seat, day.left);
  },
  answer(c, f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    const day = f.data as Day;
    const { settling } = day;
    const left = settling ? day.left : day.left - 1;
    if (o.action === 'end') return c.pop();
    if (o.action === 'move') return moveIn(c, seat, { left, ...(settling && { settling }) }, o, param);
    c.goto('act', { left } satisfies Day);
    switch (o.action) {
      case 'settled':
        return;
      case 'battle':
        return takeBattle(c, seat, o);
      case 'settle':
        if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no clearing`);
        c.emit({ type: 'named', seat, name: 'Settle' });
        placePieces(c, seat, PEACEFUL, o.to.clearing);
        return;
      case 'provoke':
        c.goto('penalty', { left } satisfies Day);
        c.emit({ type: 'named', seat, name: 'Provoke' });
        takeMilitant(c, seat, o);
        return atMilitant(c, seat, LAW.provoke);
      default:
        throw new Error(`unknown action ${o.id}`);
    }
  },
};

function moveIn(c: Ctx, seat: Seat, day: Day, o: Option, param: Json | undefined) {
  if (o.from?.at !== 'clearing' || o.to?.at !== 'clearing') throw new Error(`${o.id} is not a move`);
  const from = [...(day.settling?.from ?? []), o.from.clearing];
  c.goto('act', { left: day.left, settling: { to: o.to.clearing, from } } satisfies Day);
  takeMove(c, seat, o, param);
}

function askForAction(c: Ctx, seat: Seat, left: number) {
  const { options, unavailable: missing } = together([
    ...(left > 0
      ? [
          orElse(moveOptions(c, seat), () =>
            unavailable('move', 'You have no warriors that can move.', LAW.settle),
          ),
          orElse(battleOptions(c, seat), () =>
            unavailable('battle', 'You have no warriors in a clearing with an enemy.', LAW.settle),
          ),
          settlements(c, seat, () => true),
          provocations(c, seat),
        ]
      : []),
    sharedActions(c, seat),
  ]);
  if (left === 0 && options.length === 0) return c.pop();
  c.ask({
    seat,
    kind: 'turn.action',
    lawRef: LAW.day,
    prompt:
      left === 0
        ? 'You have no actions left.'
        : `Settle or provoke. You have ${left === 1 ? 'one action' : `${left} actions`} left.`,
    options: [...options, { id: 'end', action: 'end', label: 'Go to Evening' }],
    unavailable: missing,
    refused: left > 0 ? [...refusedMoves(c, seat), ...refusedSettlements(c, seat)] : [],
  });
}

/** The rest of a Settle: more moves into the same clearing, and then a battle or an enclave there. */
function settleOn(c: Ctx, seat: Seat, day: Day, { to, from }: NonNullable<Day['settling']>) {
  const more = moveOptions(c, seat, (at) => !from.includes(at)).filter(
    (o) => o.to?.at === 'clearing' && o.to.clearing === to,
  );
  const last = [
    ...battleOptions(c, seat, (at) => at === to),
    ...settlements(c, seat, (at) => at === to).options,
  ];
  if (more.length + last.length === 0) return c.goto('act', { left: day.left } satisfies Day);
  const shared = sharedActions(c, seat);
  const where = placeName(c, to);
  c.ask({
    seat,
    kind: 'turn.action',
    lawRef: LAW.settle,
    prompt:
      more.length > 0
        ? `Settle in ${where}: move in from other clearings, then battle or place a Peaceful enclave there.`
        : `Settle in ${where}: battle or place a Peaceful enclave there.`,
    options: [
      ...more,
      ...last,
      ...shared.options,
      { id: 'settled', action: 'settled', label: `Do no more in ${where}` },
    ],
    unavailable: shared.unavailable,
  });
}

function settlements(g: Game, seat: Seat, where: (at: ClearingId) => boolean): Choices {
  const options = clearingsOf(g)
    .filter((at) => where(at) && whyNotSettle(g, seat, at) === null)
    .map(
      (at): Option => ({
        id: `settle:${at}`,
        action: 'settle',
        label: 'Place a Peaceful enclave',
        subject: enclave(seat, PEACEFUL),
        from: { at: 'supply', seat },
        to: inClearing(at),
      }),
    );
  return orElse(options, () =>
    unavailable('settle', 'You rule no clearing that has no enclave yet.', LAW.settle),
  );
}
function whyNotSettle(g: Game, seat: Seat, at: ClearingId) {
  if (hasEnclave(g, seat, at)) return because('There is an enclave already.', LAW.settle);
  if (!doesRule(g, seat, at)) return because('You must rule the clearing.', LAW.settle);
  return cannotPlace(g, seat, PEACEFUL, at);
}
const refusedSettlements = (g: Game, seat: Seat) =>
  refusedPlaces(g, 'settle', PEACEFUL, (at) => whyNotSettle(g, seat, at));

/** Law 16.5.2. */
function provocations(g: Game, seat: Seat): Choices {
  const river = riverside(g);
  const options = militantOptions(g, {
    seat,
    who: seat,
    action: 'provoke',
    where: (at) => river.includes(at) || warriorsAt(g, at, seat) > 0,
  });
  const cards = handOf(g, seat).length > 0 ? ['You discard a random card.'] : [];
  return orElse(
    options.map((o) => ({
      ...o,
      label: `Provoke: ${o.label.charAt(0).toLowerCase()}${o.label.slice(1)}`,
      consequences: ['Every Militant enclave gets a warrior.', ...cards],
    })),
    () =>
      unavailable(
        'provoke',
        'You have no Peaceful enclave to turn, and nowhere to place another.',
        LAW.provoke,
      ),
  );
}
