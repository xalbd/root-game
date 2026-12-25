import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import {
  adjacentTo,
  buildingsAt,
  canPlace,
  clearingsOf,
  cornersOf,
  inSupply,
  oppositeOf,
} from '../../rules/queries.ts';
import { because, cannotPlace, refusedPlaces } from '../../rules/refusals.ts';
import { cornerOptions, garrison, openCorners, settle } from '../corners.ts';
import { groupFor, isAdvanced, isBesideEnemy, refusedHomelands, type Wish } from '../homelands.ts';
import { BUILDING_COUNT, BUILDINGS, keepOf } from './board.ts';

/** The setup card. Every homeland gets a building, and all three buildings are of the same size. */
const HOMELAND: Wish = { pieces: ['warrior', 'sawmill'] };
const HOMELANDS = 3;

/** Law 6.3. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    const keep = keepOf(c, seat);
    const homelands = c.s.seats[seat]?.homelands ?? [];
    if (keep === undefined && isAdvanced(c) && homelands.length < HOMELANDS && askForHomeland(c, seat))
      return;
    if (keep === undefined) return askForKeep(c, seat);
    const sites = isAdvanced(c)
      ? homelands.filter((at) => BUILDINGS.every((name) => buildingsAt(c, at, seat, name) === 0))
      : [keep, ...adjacentTo(c, keep)];
    // 1.5.4: the Furious Protector can leave too little room.
    const left = BUILDINGS.filter(
      (name) => inSupply(c, seat, name) === BUILDING_COUNT && sites.some((at) => canPlace(c, seat, name, at)),
    );
    if (left.length === 0) return c.pop();
    // 6.3.4. In any order, because only where they end up matters.
    c.ask({
      seat,
      kind: 'marquise.buildings',
      lawRef: isAdvanced(c) ? '19.8.3' : '6.3.4',
      prompt: `Place your starting ${left.length > 1 ? 'buildings' : left[0]} ${
        isAdvanced(c) ? 'in your homelands, one in each.' : 'at the keep or next to it.'
      }`,
      options: left.flatMap((name) =>
        sites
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
          sites.includes(at)
            ? cannotPlace(c, seat, name, at)
            : isAdvanced(c)
              ? because('Each goes in another of your homelands.', '19.8.3')
              : because('It is neither at your keep nor next to it.', '6.3.4'),
        ),
      ),
    });
  },
  answer(c, _f, { seat }, { action, subject, to, id }) {
    if (action === 'start' && to?.at === 'clearing') {
      settle(c, seat, to.clearing);
      return placePieces(c, seat, 'warrior', to.clearing, 2);
    }
    if (to?.at !== 'clearing' || subject?.type !== 'piece') throw new Error(`${id} places nothing`);
    if (subject.name === 'keep') return placeKeep(c, seat, to.clearing);
    placePieces(c, seat, subject.name, to.clearing);
  },
};

/** Says whether there is room for one more. */
function askForHomeland(c: Ctx, seat: Seat): boolean {
  const places = groupFor(c, seat, HOMELANDS, HOMELAND);
  if (places.length === 0) return false;
  const left = HOMELANDS - (c.s.seats[seat]?.homelands?.length ?? 0);
  c.ask({
    seat,
    kind: 'marquise.homeland',
    lawRef: '19.8.3.1',
    prompt: `Choose ${left === HOMELANDS ? 'three homelands that hang together' : left === 1 ? 'your last homeland' : 'your second homeland'}. Each gets two warriors, and every other clearing one.`,
    options: cornerOptions(seat, places, { type: 'warrior', seat }),
    unavailable: [],
    refused: refusedHomelands(c, seat, HOMELAND, places, {
      otherwise: 'Your three homelands have to be next to each other.',
    }),
  });
  return true;
}

function askForKeep(c: Ctx, seat: Seat) {
  if (isAdvanced(c)) {
    const homelands = c.s.seats[seat]?.homelands ?? [];
    const open = homelands.filter((at) => !isBesideEnemy(c, seat, at));
    const places = open.length > 0 ? open : homelands;
    return c.ask({
      seat,
      kind: 'marquise.keep',
      lawRef: '19.8.3',
      prompt: 'Place your keep in one of your homelands.',
      options: keepOptions(seat, places),
      unavailable: [],
      refused: refusedPlaces(c, 'placeKeep', 'keep', (at) =>
        places.includes(at)
          ? null
          : homelands.includes(at)
            ? because('It is next to an enemy homeland.', '19.8.3')
            : because('The keep goes in one of your homelands.', '19.8.3'),
      ),
    });
  }
  c.ask({
    seat,
    kind: 'marquise.keep',
    lawRef: '6.3.2',
    prompt: 'Choose a corner for your keep. You get a warrior everywhere except in the opposite corner.',
    options: keepOptions(seat, openCorners(c, seat)),
    unavailable: [],
    refused: refusedPlaces(c, 'placeKeep', 'keep', (at) =>
      cornersOf(c).includes(at)
        ? cannotPlace(c, seat, 'keep', at)
        : because('The keep goes in a corner clearing.', '6.3.2'),
    ),
  });
}

const keepOptions = (seat: Seat, places: ClearingId[]) =>
  places.map(
    (at): Option => ({
      id: `keep:${at}`,
      action: 'placeKeep',
      label: 'Place the keep',
      subject: { type: 'piece', seat, kind: 'token', name: 'keep' },
      from: { at: 'supply', seat },
      to: inClearing(at),
    }),
  );

function placeKeep(c: Ctx, seat: Seat, home: ClearingId) {
  if (isAdvanced(c)) {
    placePieces(c, seat, 'keep', home);
    const homelands = c.s.seats[seat]?.homelands ?? [];
    const others = clearingsOf(c).filter((at) => !homelands.includes(at));
    return garrison(c, seat, others, 1);
  }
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
