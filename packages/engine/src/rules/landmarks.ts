import { getLandmark } from '../content/landmarks.ts';
import type { FrameHandler, Game } from '../core/module.ts';
import type { ClearingId, LandmarkChoice, LandmarkId, Seat } from '../core/types.ts';
import { inClearing } from './pieces.ts';
import { adjacentTo, at, clearingsOf, cornersOf, mapOf, riverside, suitsOf } from './queries.ts';

/* Setting up landmarks (Law 19.5), before the factions. */

const clearingWith = (g: Game, slots: number) =>
  mapOf(g)
    .clearings.filter((c) => c.slots === slots && !at(g, c.id).ruin)
    .map((c) => c.id);

/** What the card of each asks of its clearing, apart from other landmarks. */
const PLACES: Record<LandmarkId, (g: Game) => ClearingId[]> = {
  ferry: riverside,
  tower: (g) => clearingsOf(g).filter((x) => at(g, x).ruin),
  lostcity: riverside,
  treetop: cornersOf,
  blackmarket: (g) => clearingWith(g, 1),
  legendaryforge: clearingsOf,
  mousehold: (g) => clearingsOf(g).filter((x) => suitsOf(g, x).includes('mouse')),
  foxburrow: (g) => clearingsOf(g).filter((x) => suitsOf(g, x).includes('fox')),
  rabbittown: (g) => clearingsOf(g).filter((x) => suitsOf(g, x).includes('rabbit')),
};

/** If every place left is next to a landmark, that no longer matters (our ruling). */
export function sitesFor(g: Game, id: LandmarkId): ClearingId[] {
  const taken = (mapOf(g).landmarks ?? []).map((x) => x.at);
  const free = (PLACES[id]?.(g) ?? []).filter((x) => !taken.includes(x));
  const apart = free.filter((x) => id === 'tower' || !adjacentTo(g, x).some((next) => taken.includes(next)));
  return apart.length > 0 ? apart : free;
}

/** The card's words without what doesn't concern this table: other maps, and how many should play. */
const setupText = (g: Game, setup: string) =>
  setup
    .replace('Not recommended for two-player games. ', '')
    .replace(
      / in a clearing on the river\. \(On the lake map, place it( in a coastal clearing\.)\)/,
      mapOf(g).coast ? '$1' : ' in a clearing on the river.',
    );

type Deal = { left: LandmarkId[]; seat: Seat };

export const landmarkSetup: FrameHandler = {
  enter(c, f) {
    if (f.step === 'deal') {
      const { count, from } = f.data as unknown as LandmarkChoice;
      const placed = (c.s.terrain?.landmarks ?? []).map((x) => x.id); // 25.5.1.2
      const left = from.filter((id) => !placed.includes(id) && (PLACES[id]?.(c) ?? []).length > 0);
      const dealt = c.shuffle(left).slice(0, count);
      c.goto('place', { left: dealt, seat: c.s.seats.length - 1 } satisfies Deal);
      c.emit({ type: 'landmarksDealt', dealt });
      return;
    }
    // The last player places the first one that was dealt, and the player before them the other (19.5.3).
    const { left, seat } = f.data as Deal;
    const [id] = left;
    if (!id) return c.pop();
    const { called, setup } = getLandmark(id);
    c.ask({
      seat,
      kind: 'landmark.place',
      lawRef: '19.5.3',
      prompt: setupText(c, setup),
      options: sitesFor(c, id).map((x) => ({
        id: `landmark:${id}:${x}`,
        action: 'landmark',
        label: `Place ${called}`,
        to: inClearing(x),
      })),
      unavailable: [],
    });
  },
  answer(c, f, _d, o) {
    const { left, seat } = f.data as Deal;
    const [id, ...later] = left;
    if (!id || o.to?.at !== 'clearing') throw new Error(`${o.id} places no landmark`);
    c.goto('place', { left: later, seat: seat - 1 } satisfies Deal);
    c.emit({ type: 'landmarkPlaced', seat, landmark: id, at: o.to.clearing });
    c.rules.landmarks[id]?.placed?.(c, o.to.clearing);
  },
};
