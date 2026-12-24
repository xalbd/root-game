import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { adjacentTo, canPlace, clearingsOf, cornersOf, inSupply, oppositeOf } from '../../rules/queries.ts';
import { because, cannotPlace, refusedPlaces } from '../../rules/refusals.ts';
import { garrison, openCorners } from '../corners.ts';
import { BUILDING_COUNT, BUILDINGS, keepOf } from './board.ts';

/** Law 6.3. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    const keep = keepOf(c, seat);
    if (keep === undefined) return askForKeep(c, seat);
    // 1.5.4: the Furious Protector can leave too little room.
    const left = BUILDINGS.filter(
      (name) =>
        inSupply(c, seat, name) === BUILDING_COUNT &&
        [keep, ...adjacentTo(c, keep)].some((at) => canPlace(c, seat, name, at)),
    );
    if (left.length === 0) return c.pop();
    // 6.3.4. In any order, because only where they end up matters.
    c.ask({
      seat,
      kind: 'marquise.buildings',
      lawRef: '6.3.4',
      prompt: `Place your starting ${left.length > 1 ? 'buildings' : left[0]} at the keep or next to it.`,
      options: left.flatMap((name) =>
        [keep, ...adjacentTo(c, keep)]
          .filter((at) => canPlace(c, seat, name, at))
          .map((at) => ({
            id: `${name}:${at}`,
            action: 'placeBuilding',
            label: `Place a ${name}`,
            subject: { type: 'piece', seat, kind: 'building', name },
            from: { at: 'supply', seat },
            to: inClearing(at),
          })),
      ),
      unavailable: [],
      refused: left.flatMap((name) =>
        refusedPlaces(c, 'placeBuilding', name, (at) =>
          at === keep || adjacentTo(c, keep).includes(at)
            ? cannotPlace(c, seat, name, at)
            : because('It is neither at your keep nor next to it.', '6.3.4'),
        ),
      ),
    });
  },
  answer(c, _f, { seat }, { subject, to, id }) {
    if (to?.at !== 'clearing' || subject?.type !== 'piece') throw new Error(`${id} places nothing`);
    if (subject.name === 'keep') return placeKeep(c, seat, to.clearing);
    placePieces(c, seat, subject.name, to.clearing);
  },
};

function askForKeep(c: Ctx, seat: Seat) {
  c.ask({
    seat,
    kind: 'marquise.keep',
    lawRef: '6.3.2',
    prompt: 'Choose a corner for your keep. You get a warrior everywhere except in the opposite corner.',
    options: openCorners(c, seat).map((at) => ({
      id: `keep:${at}`,
      action: 'placeKeep',
      label: 'Place the keep',
      subject: { type: 'piece', seat, kind: 'token', name: 'keep' },
      from: { at: 'supply', seat },
      to: inClearing(at),
    })),
    unavailable: [],
    refused: refusedPlaces(c, 'placeKeep', 'keep', (at) =>
      cornersOf(c).includes(at)
        ? cannotPlace(c, seat, 'keep', at)
        : because('The keep goes in a corner clearing.', '6.3.2'),
    ),
  });
}

function placeKeep(c: Ctx, seat: Seat, home: ClearingId) {
  c.emit({ type: 'startingClearing', seat, at: home });
  placePieces(c, seat, 'keep', home);
  // 6.3.3
  const opposite = oppositeOf(c, home);
  garrison(
    c,
    seat,
    clearingsOf(c).filter((at) => at !== opposite),
    1,
  );
}
