import type { Option, RuleChange } from '../../core/decisions.ts';
import type { Ctx, Game, Hooks } from '../../core/module.ts';
import type { Json, Location, Seat } from '../../core/types.ts';
import { ruleAfter } from '../../rules/actions.ts';
import { inClearing, movePieces } from '../../rules/pieces.ts';
import { championAt, clearingsOf, mapOf, mayMove, waysOut, whatForbidsLeaving } from '../../rules/queries.ts';
import { byFerry, ferriesFor, ferryTo, isFerried } from '../../rules/terrain.ts';
import { CAPTAINS, type Captain, isCaptain } from './board.ts';
import { actingAt, ownOf, skunksAt } from './state.ts';

export const placeId = (place: Location): string => (place.at === 'clearing' ? place.clearing : place.forest);
const isSame = (a: Location, b: Location) => a.at === b.at && placeId(a) === placeId(b);

/** Law 18.2.4. A Dash doesn't need rule between clearings either. */
function destinations(g: Game, seat: Seat, from: Location, ignoresRule: boolean): Location[] {
  if (from.at === 'clearing' && whatForbidsLeaving(g, seat, from.clearing)) return [];
  return waysOut(g, from, seat).filter(
    (to) =>
      from.at === 'forest' ||
      to.at === 'forest' ||
      ignoresRule ||
      mayMove(g, seat, from.clearing, to.clearing),
  );
}

/** With one Captain and any number of Skunks (Law 18.2.5), or with Skunks alone. */
function movesFrom(
  g: Game,
  seat: Seat,
  from: Location,
  captain: Captain | null,
  ignoresRule = false,
): Option[] {
  const skunks = skunksAt(g, seat, from);
  const led = captain ? 1 : 0;
  if (skunks + led === 0) return [];
  const ferried =
    from.at !== 'clearing'
      ? []
      : ignoresRule
        ? whatForbidsLeaving(g, seat, from.clearing)
          ? []
          : ferryTo(g, from.clearing)
        : ferriesFor(g, seat, from.clearing);
  const go = (to: Location): Option => {
    const rule = rulers(g, seat, from, to, skunks + led).map((r) => ({
      ...r,
      from: Math.max(0, r.from - led),
    }));
    return {
      id: ['move', placeId(from), placeId(to), ...(captain ? [captain] : [])].join(':'),
      action: 'move',
      label: captain ? `Move the ${CAPTAINS[captain].name}` : 'Move',
      subject: captain ? { type: 'piece', seat, kind: 'warrior', name: captain } : { type: 'warrior', seat },
      from,
      to,
      // The number is that of the Skunks.
      ...(skunks > 0 && { param: { type: 'count', min: 1 - led, max: skunks } }),
      ...(rule.length > 0 && { rule }),
    };
  };
  return [
    ...destinations(g, seat, from, ignoresRule).map(go),
    ...ferried.map((to) => byFerry(go(inClearing(to)))),
  ];
}
const rulers = (g: Game, seat: Seat, from: Location, to: Location, most: number): RuleChange[] =>
  ruleAfter(g, seat, from, to, most).rule ?? [];

/** Where the Acting Captain can go. */
export function captainMoves(g: Game, seat: Seat, ignoresRule = false): Option[] {
  const { acting } = ownOf(g, seat);
  const from = actingAt(g, seat);
  return acting && from ? movesFrom(g, seat, from, acting, ignoresRule) : [];
}

export function takeCaptainMove(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  const { from, to, subject } = o;
  if ((from?.at !== 'clearing' && from?.at !== 'forest') || (to?.at !== 'clearing' && to?.at !== 'forest'))
    throw new Error(`${o.id} is not a move`);
  const captain = subject?.type === 'piece' ? subject.name : null;
  movePieces(c, {
    actor: seat,
    from,
    to,
    pieces: [
      { seat, kind: 'warrior', count: Number(param ?? 0) },
      ...(captain ? [{ seat, kind: 'warrior' as const, name: captain, count: 1 }] : []),
    ],
    ...isFerried(o),
  });
}

/** For cards that give a move: Skunks alone, or with one Captain. */
export const ownMoves: NonNullable<Hooks['ownMoves']> = {
  options(g, { seat }, from) {
    const places: Location[] = [
      ...clearingsOf(g)
        .filter((at) => !from || from(at))
        .map(inClearing),
      ...(from ? [] : mapOf(g).forests.map(({ id }): Location => ({ at: 'forest', forest: id }))),
    ];
    return places.flatMap((place) => [
      ...(skunksAt(g, seat, place) > 0 ? movesFrom(g, seat, place, null) : []),
      ...ownOf(g, seat)
        .captains.filter((x) => {
          const there = championAt(g, seat, x);
          return isCaptain(x) && there !== null && isSame(there, place);
        })
        .flatMap((x) => movesFrom(g, seat, place, x)),
    ]);
  },
  take: (c, { seat }, o, param) => takeCaptainMove(c, seat, o, param),
};
