import { getCard } from '../../content/index.ts';
import type { Option, Refused } from '../../core/decisions.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { CardId, ClearingId, Json, Seat } from '../../core/types.ts';
import { ruleAfter } from '../../rules/actions.ts';
import { consequence, helperNote, reveal, spend } from '../../rules/cards.ts';
import { inClearing, movePieces, payPieces, placePieces } from '../../rules/pieces.ts';
import {
  canPlace,
  clearingsOf,
  doesRule,
  handOf,
  inSupply,
  matchesClearing,
  mayChange,
  suitsOf,
  warriorsAt,
} from '../../rules/queries.ts';
import { because, cannotPlace, refusedPlaces } from '../../rules/refusals.ts';
import { type Choices, orElse, unavailable } from '../choices.ts';
import { BUILDINGS, BURROW, type Building, hasTunnel, TUNNEL, tunnelsOf } from './board.ts';
import { revealedZone } from './state.ts';

/** Who builds: with a matching card (Law 12.5.1.1), or with any card thanks to the Foremole (12.5.2.1). */
export type Builder = 'assembly' | 'foremole';
const LAW: Record<Builder, string> = { assembly: '12.5.1.1', foremole: '12.5.2.1' };
/** A tunnel leads this many warriors out of the Burrow at once (Law 12.5.1.5). */
const PARTY = 4;

const cardsFor = (g: Game, seat: Seat, at: ClearingId, by: Builder): CardId[] =>
  handOf(g, seat).filter((card) => by === 'foremole' || matchesClearing(g, card, at));
const placeOf = (o: Option): ClearingId => {
  if (o.to?.at !== 'clearing') throw new Error(`${o.id} has no clearing`);
  return o.to.clearing;
};

/** Where a building could go if the cards allow it. */
const sitesFor = (g: Game, seat: Seat, name: Building): ClearingId[] =>
  inSupply(g, seat, name) === 0
    ? []
    : clearingsOf(g).filter((at) => doesRule(g, seat, at) && canPlace(g, seat, name, at));
export const hasSite = (g: Game, seat: Seat): boolean =>
  BUILDINGS.some((name) => sitesFor(g, seat, name).length > 0);

export function buildOptions(g: Game, seat: Seat, by: Builder): Choices {
  const no = (reason: string) => unavailable('build', reason, LAW[by]);
  if (BUILDINGS.every((name) => inSupply(g, seat, name) === 0))
    return no('All your buildings are on the map.');
  if (!hasSite(g, seat)) return no('No clearing you rule has an open slot.');
  const options = BUILDINGS.flatMap((name) =>
    sitesFor(g, seat, name).flatMap((at) =>
      cardsFor(g, seat, at, by).map(
        (card): Option => ({
          id: `build:${name}:${at}:${card}`,
          action: 'build',
          label: `Build a ${name} by showing ${getCard(card).name}`,
          subject: { type: 'piece', seat, kind: 'building', name },
          from: { at: 'supply', seat },
          to: inClearing(at),
          card,
          ...(by === 'assembly' && consequence(helperNote(g, seat, card, suitsOf(g, at)))),
        }),
      ),
    ),
  );
  return orElse(options, () =>
    no(
      by === 'foremole'
        ? 'You have no card to reveal.'
        : 'You have no card that matches a clearing you rule with an open slot.',
    ),
  );
}

export const refusedBuilds = (g: Game, seat: Seat, by: Builder): Refused[] =>
  BUILDINGS.flatMap((name) =>
    refusedPlaces(g, 'build', name, (at) => {
      if (inSupply(g, seat, name) === 0) return because(`All your ${name}s are on the map.`, LAW[by]);
      if (!doesRule(g, seat, at)) return because('You must rule the clearing.', LAW[by]);
      const no = cannotPlace(g, seat, name, at);
      if (no) return no;
      return cardsFor(g, seat, at, by).length === 0
        ? because('You have no card that matches the clearing.', LAW[by])
        : null;
    }),
  );

export function takeBuild(c: Ctx, seat: Seat, o: Option, by: Builder) {
  if (o.subject?.type !== 'piece' || o.card === undefined) throw new Error(`${o.id} is not a building`);
  const at = placeOf(o);
  const own = getCard(o.card).suit;
  reveal(c, seat, o.card, by === 'foremole' ? [own] : suitsOf(c, at), revealedZone(seat));
  placePieces(c, seat, o.subject.name, at);
}

const DIG = '12.5.1.5';
/** Law 12.5.1.5. Once all tunnels are on the map, one of them moves (12.2.4). */
export function digOptions(g: Game, seat: Seat): Choices {
  const no = (reason: string) => unavailable('dig', reason, DIG);
  const waiting = warriorsAt(g, BURROW, seat);
  const sites = clearingsOf(g).filter((at) => !hasTunnel(g, seat, at) && canPlace(g, seat, TUNNEL, at));
  const sources =
    inSupply(g, seat, TUNNEL) > 0 ? [null] : tunnelsOf(g, seat).filter((at) => mayChange(g, seat, at));
  const options = sites.flatMap((at) => {
    const cards = cardsFor(g, seat, at, 'assembly');
    // Without anyone in the Burrow, the tunnel is all there is.
    const party: Pick<Option, 'param' | 'rule'> =
      waiting > 0 && cards.length > 0
        ? {
            param: { type: 'count', min: 1, max: Math.min(PARTY, waiting) },
            ...ruleAfter(g, seat, BURROW, at),
          }
        : {};
    return cards.flatMap((card) =>
      sources.map(
        (from): Option => ({
          id: `dig:${at}:${card}${from ? `:${from}` : ''}`,
          action: 'dig',
          label: `Dig a tunnel for ${getCard(card).name}`,
          subject: { type: 'piece', seat, kind: 'token', name: TUNNEL },
          from: from ? inClearing(from) : { at: 'supply', seat },
          to: inClearing(at),
          card,
          ...party,
          ...consequence(helperNote(g, seat, card, suitsOf(g, at))),
        }),
      ),
    );
  });
  return orElse(options, () => no('You have no card that matches a clearing without a tunnel.'));
}

export const refusedDigs = (g: Game, seat: Seat): Refused[] =>
  refusedPlaces(g, 'dig', TUNNEL, (at) => {
    if (hasTunnel(g, seat, at)) return because('There is a tunnel already.', DIG);
    const no = cannotPlace(g, seat, TUNNEL, at);
    if (no) return no;
    return cardsFor(g, seat, at, 'assembly').length === 0
      ? because('You have no card that matches the clearing.', DIG)
      : null;
  });

export function takeDig(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  if (o.card === undefined) throw new Error(`${o.id} has no card`);
  const at = placeOf(o);
  c.emit({ type: 'named', seat, name: 'Dig' });
  spend(c, seat, o.card, suitsOf(c, at));
  if (o.from?.at === 'clearing')
    payPieces(c, [{ seat, kind: 'token', name: TUNNEL, count: 1, at: o.from.clearing }]);
  placePieces(c, seat, TUNNEL, at);
  if (param === undefined) return;
  movePieces(c, {
    actor: seat,
    from: inClearing(BURROW),
    to: inClearing(at),
    pieces: [{ seat, kind: 'warrior', count: Number(param) }],
  });
}
