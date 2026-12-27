import type { Option, Refused } from '../../core/decisions.ts';
import type { Ctx, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { inClearing, payPieces, placePieces } from '../../rules/pieces.ts';
import { clearingsOf, inSupply, warriorsAt } from '../../rules/queries.ts';
import { because, cannotPlace, refusedPlaces } from '../../rules/refusals.ts';
import { type Choices, orElse, unavailable } from '../choices.ts';
import { PLOT, PLOTS, type Plot } from './board.ts';
import { type CorvidEvent, faceDown, faceUp, placedThisTurn, plotAt, plotsLeft } from './state.ts';

const PLOT_LAW = '13.5.2';
const TRICK_LAW = '13.5.4';
export const say = (c: Ctx, seat: Seat, event: CorvidEvent) => c.emit({ type: 'faction', seat, event });

/** Law 13.5.2: one warrior, and one more for each plot placed this turn. */
export const costOf = (g: Game, seat: Seat): number => 1 + placedThisTurn(g, seat);
const available = (g: Game, seat: Seat): Plot[] => {
  const left = plotsLeft(g, seat);
  return PLOTS.filter((plot) => left[plot] > 0);
};

/** Why no plot can be placed here, or null. */
function whyNot(g: Game, seat: Seat, at: ClearingId) {
  if (plotAt(g, seat, at)) return because('It has a plot already.', '13.2.2.2');
  const cost = costOf(g, seat);
  if (warriorsAt(g, at, seat) < cost)
    return because(`It takes ${cost === 1 ? 'a warrior' : `${cost} warriors`} from there.`, PLOT_LAW);
  return cannotPlace(g, seat, PLOT, at);
}

export function plotOptions(g: Game, seat: Seat): Choices {
  if (inSupply(g, seat, PLOT) === 0) return unavailable('plot', 'All your plots are on the map.', PLOT_LAW);
  const count = costOf(g, seat);
  const places = clearingsOf(g).filter((at) => !whyNot(g, seat, at));
  const options = available(g, seat).flatMap((plot) =>
    places.map(
      (at): Option => ({
        id: `plot:${plot}:${at}`,
        action: 'plot',
        label: `Place ${plot === 'extortion' ? 'an' : 'a'} ${plot}`,
        subject: { type: 'piece', seat, kind: 'token', name: plot },
        from: { at: 'supply', seat },
        to: inClearing(at),
        costs: [{ subject: { type: 'warrior', seat }, from: inClearing(at), count }],
      }),
    ),
  );
  return orElse(options, () =>
    unavailable(
      'plot',
      `You need ${count === 1 ? 'a warrior' : `${count} warriors`} in a clearing without a plot.`,
      PLOT_LAW,
    ),
  );
}
export const refusedPlots = (g: Game, seat: Seat): Refused[] =>
  available(g, seat).flatMap((plot) => refusedPlaces(g, 'plot', plot, (at) => whyNot(g, seat, at)));

export function takePlot(c: Ctx, seat: Seat, o: Option) {
  if (o.to?.at !== 'clearing' || o.subject?.type !== 'piece') throw new Error(`${o.id} is no plot`);
  const at = o.to.clearing;
  const plot = o.subject.name as Plot;
  payPieces(c, [{ seat, kind: 'warrior', name: 'warrior', count: costOf(c, seat), at }]);
  say(c, seat, { type: 'plotted', at, plot, turn: c.s.turn.number });
  placePieces(c, seat, PLOT, at);
}

/** Law 13.5.4. Two that look the same to everyone are left out, but two face-down ones may be alike. */
export function trickOptions(g: Game, seat: Seat): Choices {
  const canTell = (a: ClearingId, b: ClearingId) => plotAt(g, seat, a)?.plot !== plotAt(g, seat, b)?.plot;
  const pairs = (places: ClearingId[], fits: (a: ClearingId, b: ClearingId) => boolean) =>
    places.flatMap((a) => places.filter((b) => b !== a && fits(a, b)).map((b) => [a, b] as const));
  const all = [...pairs(faceDown(g, seat), () => true), ...pairs(faceUp(g, seat), canTell)];
  const options = all.map(
    ([a, b]): Option => ({
      id: `trick:${a}:${b}`,
      action: 'trick',
      label: 'Swap plots',
      from: inClearing(a),
      to: inClearing(b),
    }),
  );
  return orElse(options, () =>
    unavailable('trick', 'It takes two plots that are both face up or both face down.', TRICK_LAW),
  );
}
/** They change places, whatever stops pieces from moving or being placed. */
export function takeTrick(c: Ctx, seat: Seat, o: Option) {
  if (o.from?.at !== 'clearing' || o.to?.at !== 'clearing') throw new Error(`${o.id} is no trick`);
  say(c, seat, { type: 'tricked', at: o.from.clearing, with: o.to.clearing });
}
