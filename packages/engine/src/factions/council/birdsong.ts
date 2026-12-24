import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { CardId, ClearingId, Json, Seat } from '../../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../../rules/actions.ts';
import { cardOptions, consequence, discard, helperNote, reveal, subjectCard } from '../../rules/cards.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import {
  canPlace,
  clearingsOf,
  doesRule,
  handOf,
  inSupply,
  matchesClearing,
  placeName,
  suitsOf,
} from '../../rules/queries.ts';
import { type Choices, orElse, together, unavailable } from '../choices.ts';
import { assembliesLeft, CLOSED, hasAssembly, LOYALISTS, loyalistsOf } from './board.ts';
import { loyalistOption, placeLoyalists, releaseLoyalist } from './loyalists.ts';
import { revealedZone } from './state.ts';

const LAW = { move: '17.4.1', recruit: '17.4.2', battle: '17.4.3', assemble: '17.4.4' };
const BACK: Option = { id: 'back', action: 'back', label: 'Choose another card' };

/** Law 17.4: first a card, then what to do with it. Nothing is shown before both are chosen. */
export const birdsong: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'act') return askForAction(c, seat, f.data as CardId);
    const hand = handOf(c, seat);
    const usable = hand.filter((card) => actions(c, seat, card).options.length > 0);
    const shared = sharedActions(c, seat);
    if (hand.length === 0 && shared.options.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '17.4',
      prompt: 'Reveal a card to act in a clearing of its suit. Most cards come back in Evening.',
      options: [
        ...cardOptions(usable, 'reveal', 'Reveal', { zone: 'hand', seat }, revealedZone(seat)),
        ...releases(c, seat),
        ...shared.options,
        { id: 'end', action: 'end', label: 'Go to Daylight' },
      ],
      unavailable: [
        ...(usable.length === 0
          ? [{ action: 'reveal', reason: 'No card in your hand lets you do anything.', lawRef: '17.4' }]
          : []),
        ...shared.unavailable,
      ],
    });
  },
  answer(c, f, { seat }, o, param) {
    if (f.step !== 'act') {
      if (takeShared(c, seat, o, param)) return;
      if (o.action === 'releaseLoyalist') return releaseLoyalist(c, seat);
      return o.action === 'end' ? c.pop() : c.goto('act', subjectCard(o));
    }
    const card = f.data as CardId;
    c.goto('start', null);
    if (o.action !== 'back') act(c, seat, card, o, param);
  },
};

/** Law 17.2.1: at any time, but it only matters when no other warrior is left to recruit. */
const releases = (g: Game, seat: Seat): Option[] =>
  loyalistsOf(g, seat) > 0 && inSupply(g, seat, 'warrior') === 0
    ? [
        {
          id: 'release',
          action: 'releaseLoyalist',
          label: 'Return a Loyalist to your supply',
          subject: { type: 'warrior', seat },
          from: { at: 'box', seat, box: LOYALISTS },
          to: { at: 'supply', seat },
        },
      ]
    : [];

function askForAction(c: Ctx, seat: Seat, card: CardId) {
  const { options, unavailable: missing } = actions(c, seat, card);
  c.ask({
    seat,
    kind: 'council.act',
    lawRef: '17.4',
    prompt: `Act with ${getCard(card).name}: move, recruit, battle or assemble.`,
    options: [...options.map((o) => withNote(c, seat, card, o)), BACK],
    unavailable: missing,
  });
}

/** Says so if the card only fits thanks to another one. */
function withNote(g: Game, seat: Seat, card: CardId, o: Option): Option {
  const place = o.action === 'move' ? o.from : o.to;
  const notes = place?.at === 'clearing' ? helperNote(g, seat, card, suitsOf(g, place.clearing)) : [];
  return { ...o, card, ...consequence([...(o.consequences ?? []), ...notes]) };
}

function actions(g: Game, seat: Seat, card: CardId): Choices {
  const fits = (at: ClearingId) => matchesClearing(g, card, at);
  return together([
    orElse(moveOptions(g, seat, fits), () =>
      unavailable('move', 'You have no warriors that can move from a clearing of its suit.', LAW.move),
    ),
    recruits(g, seat, fits),
    orElse(
      battleOptions(g, seat, fits).map((o) =>
        o.to?.at === 'clearing' && hasAssembly(g, seat, o.to.clearing)
          ? { ...o, consequences: ['You have an assembly there, so the card is discarded.'] }
          : o,
      ),
      () => unavailable('battle', 'You share no clearing of its suit with an enemy.', LAW.battle),
    ),
    assemblies(g, seat, fits),
  ]);
}

function recruits(g: Game, seat: Seat, fits: (at: ClearingId) => boolean): Choices {
  if (inSupply(g, seat, 'warrior') === 0)
    return unavailable('recruit', 'You have no warriors left in your supply.', LAW.recruit);
  const places = clearingsOf(g).filter((at) => fits(at) && canPlace(g, seat, 'warrior', at));
  const options = places.map(
    (at): Option => ({
      id: `recruit:${at}`,
      action: 'recruit',
      label: 'Recruit a warrior',
      subject: { type: 'warrior', seat },
      from: { at: 'supply', seat },
      to: inClearing(at),
    }),
  );
  return orElse(options, () =>
    unavailable('recruit', 'An enemy stops you from placing warriors there.', LAW.recruit),
  );
}

function assemblies(g: Game, seat: Seat, fits: (at: ClearingId) => boolean): Choices {
  const no = (reason: string) => unavailable('assemble', reason, LAW.assemble);
  if (assembliesLeft(g, seat) === 0) return no('All your assemblies are on the map.');
  const places = clearingsOf(g).filter(
    (at) => fits(at) && !hasAssembly(g, seat, at) && canPlace(g, seat, CLOSED, at),
  );
  const options = places.map(
    (at): Option => ({
      id: `assemble:${at}`,
      action: 'assemble',
      label: 'Assemble',
      subject: { type: 'piece', seat, kind: 'token', name: CLOSED },
      from: { at: 'supply', seat },
      to: inClearing(at),
      ...(!doesRule(g, seat, at) && {
        consequences: [
          loyalistOption(g, seat, at).length > 0
            ? 'Unless you rule there with the Loyalists you place, the card is discarded.'
            : "You don't rule there, so the card is discarded.",
        ],
      }),
    }),
  );
  return orElse(options, () => no('There is an assembly in every clearing of its suit.'));
}

function act(c: Ctx, seat: Seat, card: CardId, o: Option, param: Json | undefined) {
  const place = o.action === 'move' ? o.from : o.to;
  reveal(c, seat, card, place?.at === 'clearing' ? suitsOf(c, place.clearing) : [], revealedZone(seat));
  if (o.action === 'move') return takeMove(c, seat, o, param);
  if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no clearing`);
  const at = o.to.clearing;
  if (o.action === 'recruit') return placePieces(c, seat, 'warrior', at);
  if (o.action === 'battle') {
    if (hasAssembly(c, seat, at)) discard(c, seat, card, revealedZone(seat));
    return takeBattle(c, seat, o);
  }
  placePieces(c, seat, CLOSED, at);
  c.push('council.assemble', 'loyalists', { at, card } satisfies Assembling);
}

type Assembling = { at: ClearingId; card: CardId };
/** Law 17.4.4: Loyalists, and then whether the card stays. */
export const assemble: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const { at, card } = f.data as Assembling;
    const options = loyalistOption(c, seat, at);
    if (f.step === 'rule' || options.length === 0) {
      c.pop();
      if (!doesRule(c, seat, at)) discard(c, seat, card, revealedZone(seat));
      return;
    }
    c.ask({
      seat,
      kind: 'council.loyalists',
      lawRef: LAW.assemble,
      prompt: `Place Loyalists at the assembly in ${placeName(c, at)}?${
        doesRule(c, seat, at) ? '' : ` Without ruling there, you discard ${getCard(card).name}.`
      }`,
      options: [...options, { id: 'none', action: 'decline', label: 'Place none' }],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o, param) {
    c.goto('rule', f.data);
    if (o.action === 'placeLoyalists') placeLoyalists(c, seat, (f.data as Assembling).at, param);
  },
};
