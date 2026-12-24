import { getCard } from '../content/index.ts';
import type { Option, Unavailable } from '../core/decisions.ts';
import type { Ctx, Game, Movement } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { drawCards, spend } from './cards.ts';
import {
  doesRule,
  handOf,
  isPresent,
  isScorched,
  mapOf,
  movesWithoutRule,
  whatForbidsLeaving,
} from './queries.ts';
import { score } from './score.ts';

/* What the maps of the expansions add to everyone's turn (Law 25). */

const FERRY = 'ferry';
const OPENED = 'openPath';

/** Law 25.3.5: where the Ferry can still take someone from here, whoever rules. */
export function ferryTo(g: Game, from: ClearingId): ClearingId[] {
  const { ferry, coast = [] } = mapOf(g);
  if (ferry !== from || g.s.turn.used.includes(FERRY)) return [];
  return coast.filter((at) => at !== from && !isScorched(g, at));
}
/** Unlike a river, the Ferry never does without rule, even for swimmers. */
export const ferriesFor = (g: Game, seat: Seat, from: ClearingId): ClearingId[] =>
  whatForbidsLeaving(g, seat, from)
    ? []
    : ferryTo(g, from).filter(
        (to) => movesWithoutRule(g, seat) || doesRule(g, seat, from) || doesRule(g, seat, to),
      );
/** For the movement that such an option leads to. */
export const isFerried = (o: Option): Pick<Movement, 'ferry'> => (o.ferry ? { ferry: true } : {});
/** What sets such a move apart. Somebody who swims can also go there without it. */
export const byFerry = (o: Option): Option => ({
  ...o,
  id: `${o.id}:${FERRY}`,
  label: `${o.label} with the Ferry`,
  note: 'draws a card',
  ferry: true,
});
/** After a move with it: it goes along, and everyone whose pieces moved draws a card. */
export function takeFerry(c: Ctx, { to, pieces }: Movement) {
  if (to.at !== 'clearing') throw new Error('the Ferry stays on the lake');
  c.emit({ type: 'ferryMoved', to: to.clearing, key: FERRY });
  for (const seat of new Set(pieces.map((p) => p.seat))) drawCards(c, seat);
}

/** Law 25.4.3: spend any card to open a closed path for good. */
export function openings(g: Game, seat: Seat): { options: Option[]; unavailable: Unavailable[] } {
  const none = { options: [], unavailable: [] };
  const { closed = [], bends } = mapOf(g);
  // Those of the Marsh are flooded, and stay so.
  if (closed.length === 0 || bends) return none;
  const no = (reason: string) => ({
    options: [],
    unavailable: [{ action: OPENED, reason, lawRef: '25.4.3' }],
  });
  if (g.s.turn.used.includes(OPENED)) return no('You have opened a path this turn.');
  const near = closed.filter((path) => path.some((at) => isPresent(g, at, seat)));
  if (near.length === 0) return no('You have no pieces beside a closed path.');
  // An empty hand is no secret.
  const cards = handOf(g, seat);
  if (cards.length === 0) return no('You have no card to spend.');
  return {
    options: near.flatMap(([a, b]) =>
      cards.map(
        (card): Option => ({
          id: `${OPENED}:${a}-${b}:${card}`,
          action: OPENED,
          label: 'Open the path',
          from: { at: 'clearing', clearing: a },
          to: { at: 'clearing', clearing: b },
          card,
          points: 1,
        }),
      ),
    ),
    unavailable: [],
  };
}
export function takeOpening(c: Ctx, seat: Seat, o: Option): boolean {
  if (o.action !== OPENED || !o.card || o.from?.at !== 'clearing' || o.to?.at !== 'clearing') return false;
  spend(c, seat, o.card, [getCard(o.card).suit]);
  c.emit({ type: 'pathOpened', seat, path: `${o.from.clearing}-${o.to.clearing}`, key: OPENED });
  score(c, [{ seat, points: 1, reason: 'opening a path' }]);
  return true;
}

/** Law 25.4.4, at the end of a player's Evening. */
export function scorePass(c: Ctx, seat: Seat) {
  const { tower } = mapOf(c);
  if (tower && doesRule(c, seat, tower)) score(c, [{ seat, points: 1, reason: 'the Tower' }]);
}
