import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { placePieces } from '../../rules/pieces.ts';
import { adjacentTo, clearingsAround, edgeOf, mapOf, warriorsAt } from '../../rules/queries.ts';
import { cornerOptions, startingCorners } from '../corners.ts';
import { RELICS, VALUES } from './board.ts';

const GROUP = 4;
type Setting = { seat: Seat; left?: string[] };

/** Law 15.3. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat, left = [] } = f.data as Setting;
    switch (f.step) {
      case 'start': {
        // 15.3.1
        const relics = c.shuffle(RELICS.flatMap((relic) => VALUES.map((): string => relic)));
        const { forests } = mapOf(c);
        fill(c, seat, relics, forests);
        return c.goto('corner', { seat, left: relics.slice(forests.length) } satisfies Setting);
      }
      case 'corner':
        return pick(c, seat, startingCorners(c, seat), {
          kind: 'keepers.corner',
          prompt: 'Choose the corner where your first four warriors start.',
        });
      case 'edge':
        return pick(c, seat, nextOnEdge(c, seat), {
          kind: 'keepers.edge',
          prompt: 'Place four more warriors in the next clearing along the map edge.',
        });
      default: {
        // 15.3.4
        const far = mapOf(c).forests.filter(({ id }) =>
          clearingsAround(c, id).every((at) => warriorsAt(c, at, seat) === 0),
        );
        c.pop();
        for (let i = 0; far.length > 0 && i < left.length; i += far.length)
          fill(c, seat, left.slice(i), c.shuffle(far));
      }
    }
  },
  answer(c, f, { seat }, o) {
    if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no clearing`);
    settle(c, seat, f.step, o.to.clearing);
  },
};

/** One in each forest, as far as they go. */
function fill(c: Ctx, seat: Seat, relics: string[], forests: { id: string }[]) {
  const tokens = forests.flatMap(({ id }, i) => (relics[i] ? [{ name: relics[i], forest: id }] : []));
  if (tokens.length > 0) c.emit({ type: 'forestsFilled', seat, tokens });
}

/** Law 15.3.3. */
function nextOnEdge(g: Game, seat: Seat): ClearingId[] {
  const edge = edgeOf(g);
  const home = g.s.seats[seat]?.home;
  return home ? adjacentTo(g, home, seat).filter((at) => edge.includes(at)) : [];
}
function pick(c: Ctx, seat: Seat, places: ClearingId[], about: { kind: string; prompt: string }) {
  const [only] = places;
  const step = about.kind === 'keepers.corner' ? 'corner' : 'edge';
  if (only !== undefined && places.length === 1) return settle(c, seat, step, only);
  c.ask({
    seat,
    ...about,
    lawRef: '15.3.3',
    options: cornerOptions(seat, places, { type: 'warrior', seat }),
    unavailable: [],
  });
}
function settle(c: Ctx, seat: Seat, step: string, at: ClearingId) {
  c.goto(step === 'corner' ? 'edge' : 'rest');
  if (step === 'corner') c.emit({ type: 'startingClearing', seat, at });
  placePieces(c, seat, 'warrior', at, GROUP);
}
