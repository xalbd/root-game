import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { consequence, helperNote, spend } from '../../rules/cards.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { inClearing, payPieces, placePieces } from '../../rules/pieces.ts';
import {
  canPlace,
  clearingsOf,
  edgeOf,
  handOf,
  inSupply,
  matchesClearing,
  suitsOf,
  warriorsAt,
} from '../../rules/queries.ts';
import { type Choices, orElse, together, unavailable } from '../choices.ts';
import { WAY_NAMES, wayType } from './board.ts';
import { waysAt, waysLeft } from './state.ts';

const RECRUITS = 2;
const LAW = { encamp: '15.4.1', decamp: '15.4.2', recruit: '15.4.3' };
/** Clearings where they encamped and decamped this turn, since each allows it once. */
type Dawn = { encamped: ClearingId[]; decamped: ClearingId[] };

/** Law 15.4: three steps in one menu. Whatever belongs to a later step ends those before it. */
export const birdsong: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const dawn = (f.data ?? { encamped: [], decamped: [] }) as Dawn;
    const none: Choices = { options: [], unavailable: [] };
    const shared = sharedActions(c, seat);
    const { options, unavailable: missing } = together([
      f.step === 'start' ? encampOptions(c, seat, dawn.encamped) : none,
      f.step === 'recruit' ? none : decampOptions(c, seat, dawn.decamped),
      recruitOptions(c, seat),
      shared,
    ]);
    // Everyone can see that there is nothing to do.
    if (options.length === 0 && handOf(c, seat).length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: f.step === 'start' ? '15.4' : f.step === 'decamp' ? LAW.decamp : LAW.recruit,
      prompt:
        f.step === 'start'
          ? 'Encamp, then decamp, then recruit, or go on.'
          : f.step === 'decamp'
            ? 'Decamp more, then recruit, or go on.'
            : 'Recruit more, or go on.',
      options: [...options, { id: 'end', action: 'end', label: 'Go to Daylight' }],
      unavailable: missing,
    });
  },
  answer(c, f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return c.pop();
    const dawn = (f.data ?? { encamped: [], decamped: [] }) as Dawn;
    const place = o.action === 'decamp' ? o.from : o.to;
    if (place?.at !== 'clearing') throw new Error(`${o.id} is nowhere`);
    const at = place.clearing;
    if (o.action === 'recruit') {
      c.goto('recruit', dawn);
      if (!o.card) throw new Error(`${o.id} costs no card`);
      spend(c, seat, o.card, suitsOf(c, at));
      return placePieces(c, seat, 'warrior', at, RECRUITS);
    }
    if (o.subject?.type !== 'piece') throw new Error(`${o.id} is no waystation`);
    const { name } = o.subject;
    if (o.action === 'encamp') {
      c.goto('start', { ...dawn, encamped: [...dawn.encamped, at] });
      return encamp(c, seat, name, at);
    }
    c.goto('decamp', { ...dawn, decamped: [...dawn.decamped, at] });
    c.emit({ type: 'named', seat, name: 'Decamp' });
    payPieces(c, [{ seat, kind: 'building', name, count: 1, at }]);
    placePieces(c, seat, 'warrior', at);
  },
};

/** With no warriors and no waystations on the map, they come back from its edge (Law 15.4.1). */
const isGone = (g: Game, seat: Seat): boolean =>
  clearingsOf(g).every((at) => warriorsAt(g, at, seat) === 0 && waysAt(g, seat, at).length === 0);

function encampOptions(g: Game, seat: Seat, done: ClearingId[]): Choices {
  const no = (reason: string) => unavailable('encamp', reason, LAW.encamp);
  const ways = waysLeft(g, seat);
  if (ways.length === 0) return no('All your waystations are on the map.');
  const isBack = isGone(g, seat);
  const open = (isBack ? edgeOf(g) : clearingsOf(g).filter((at) => warriorsAt(g, at, seat) > 0)).filter(
    (at) => !done.includes(at),
  );
  const places = open.filter((at) => canPlace(g, seat, ways[0] as string, at));
  const options = places.flatMap((at) =>
    ways.map(
      (name): Option => ({
        id: `encamp:${at}:${name}`,
        action: 'encamp',
        label: isBack ? 'Return with a waystation' : 'Encamp',
        subject: { type: 'piece', seat, kind: 'building', name },
        from: { at: 'supply', seat },
        to: inClearing(at),
        ...(!isBack && {
          costs: [{ subject: { type: 'warrior', seat }, from: inClearing(at), count: 1 }],
        }),
      }),
    ),
  );
  return orElse(options, () =>
    no(
      open.length === 0
        ? 'You have encamped wherever you have warriors.'
        : 'No clearing with your warriors has an open slot.',
    ),
  );
}
function encamp(c: Ctx, seat: Seat, name: string, at: ClearingId) {
  const isBack = isGone(c, seat);
  c.emit({ type: 'named', seat, name: 'Encamp' });
  if (!isBack) payPieces(c, [{ seat, kind: 'warrior', name: 'warrior', count: 1, at }]);
  placePieces(c, seat, name, at);
  if (isBack) placePieces(c, seat, 'warrior', at);
}

function decampOptions(g: Game, seat: Seat, done: ClearingId[]): Choices {
  const no = (reason: string) => unavailable('decamp', reason, LAW.decamp);
  if (inSupply(g, seat, 'warrior') === 0) return no('You have no warriors left in your supply.');
  const options = clearingsOf(g)
    .filter((at) => !done.includes(at) && canPlace(g, seat, 'warrior', at))
    .flatMap((at) =>
      (g.s.board[at]?.buildings ?? [])
        .filter((b) => b.seat === seat && wayType(b.name))
        .map(
          ({ name }): Option => ({
            id: `decamp:${at}:${name}`,
            action: 'decamp',
            label: 'Decamp',
            subject: { type: 'piece', seat, kind: 'building', name },
            from: inClearing(at),
          }),
        ),
    );
  return orElse(options, () =>
    no(
      waysLeft(g, seat).length === WAY_NAMES.length
        ? 'You have no waystation on the map.'
        : 'You have decamped wherever you can.',
    ),
  );
}

function recruitOptions(g: Game, seat: Seat): Choices {
  const no = (reason: string) => unavailable('recruit', reason, LAW.recruit);
  if (inSupply(g, seat, 'warrior') === 0) return no('You have no warriors left in your supply.');
  const places = clearingsOf(g).filter((at) => waysAt(g, seat, at).length > 0);
  if (places.length === 0) return no('You have no waystation on the map.');
  const options = places
    .filter((at) => canPlace(g, seat, 'warrior', at))
    .flatMap((at) =>
      handOf(g, seat)
        .filter((card) => matchesClearing(g, card, at))
        .map(
          (card): Option => ({
            id: `recruit:${at}:${card}`,
            action: 'recruit',
            label: 'Recruit two warriors',
            subject: { type: 'warrior', seat },
            from: { at: 'supply', seat },
            to: inClearing(at),
            card,
            ...consequence(helperNote(g, seat, card, suitsOf(g, at))),
          }),
        ),
    );
  return orElse(options, () => no('You have no card that matches a waystation.'));
}
