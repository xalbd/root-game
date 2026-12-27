import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, ClearingSuit, Seat, Suit } from '../../core/types.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { canPlace, clearingsOf, suitsOf, warriorsAt } from '../../rules/queries.ts';
import { cornerOptions, settle } from '../corners.ts';
import { homelandsFor, isAdvanced, refusedHomelands, type Wish } from '../homelands.ts';
import { PLOT, PLOTS, type Plot } from './board.ts';
import { say } from './plots.ts';

const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];

/** Clearings of a suit that has no warrior yet. */
function openPlaces(g: Game, seat: Seat): ClearingId[] {
  const places = clearingsOf(g);
  // In the advanced setup, one is in their homeland already.
  const { homelands = [] } = g.s.seats[seat] ?? {};
  const taken = places.filter((at) => warriorsAt(g, at, seat) > (homelands.includes(at) ? 1 : 0));
  return places.filter(
    (at) =>
      !taken.includes(at) &&
      canPlace(g, seat, 'warrior', at) &&
      areOfEach([...taken, at].map((x) => suitsOf(g, x))),
  );
}
/** Whether each clearing can stand for another suit. Only the Lost City has a choice. */
const areOfEach = ([first, ...others]: ClearingSuit[][], left: ClearingSuit[] = SUITS): boolean =>
  !first ||
  left.some(
    (x) =>
      first.includes(x) &&
      areOfEach(
        others,
        left.filter((y) => y !== x),
      ),
  );

/** Law 13.3.2: in any order. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    if (isAdvanced(c) && f.step === 'start') return askForHomeland(c, seat);
    if (f.step === 'plot') return askForPlot(c, seat);
    const places = openPlaces(c, seat);
    if (places.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'corvid.scatter',
      lawRef: isAdvanced(c) ? '19.8.3' : '13.3.2',
      prompt: 'Place a warrior in one clearing of each suit.',
      options: places.map((at) => ({
        id: `scatter:${at}`,
        action: 'scatter',
        label: 'Place a warrior',
        subject: { type: 'warrior', seat },
        from: { at: 'supply', seat },
        to: inClearing(at),
      })),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no clearing`);
    const at = o.to.clearing;
    if (o.action === 'plot' && o.subject?.type === 'piece') {
      // Placed before the first turn, so it makes none dearer (13.5.2).
      say(c, seat, { type: 'plotted', at, plot: o.subject.name as Plot, turn: 0 });
      placePieces(c, seat, PLOT, at);
      return c.goto('scatter');
    }
    if (o.action === 'start') {
      settle(c, seat, at);
      c.goto('plot');
    }
    placePieces(c, seat, 'warrior', o.to.clearing);
  },
};

const HOMELAND: Wish = { pieces: ['warrior', PLOT] };
function askForHomeland(c: Ctx, seat: Seat) {
  const places = homelandsFor(c, seat, HOMELAND);
  c.ask({
    seat,
    kind: 'corvid.homeland',
    lawRef: '19.8.3.1',
    prompt: 'Choose your homeland, for a warrior and a plot. It can be any clearing.',
    options: cornerOptions(seat, places, { type: 'warrior', seat }),
    unavailable: [],
    refused: refusedHomelands(c, seat, HOMELAND, places),
  });
}
function askForPlot(c: Ctx, seat: Seat) {
  const at = c.s.seats[seat]?.home;
  if (!at) throw new Error('the Corvids have no homeland');
  c.ask({
    seat,
    kind: 'corvid.firstPlot',
    lawRef: '19.8.3',
    prompt: 'Choose the plot that lies face down in your homeland. Nobody else sees which it is.',
    options: PLOTS.map((plot) => ({
      id: `plot:${plot}:${at}`,
      action: 'plot',
      label: `Place ${plot === 'extortion' ? 'an' : 'a'} ${plot}`,
      subject: { type: 'piece', seat, kind: 'token', name: plot },
      from: { at: 'supply', seat },
      to: inClearing(at),
    })),
    unavailable: [],
  });
}
