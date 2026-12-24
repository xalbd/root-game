import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { cardOptions, drawAndDiscard, giveCard, placeOf, subjectCard } from '../../rules/cards.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { payPieces } from '../../rules/pieces.ts';
import { clearingsOf, handOf, mayChange, warriorsAt } from '../../rules/queries.ts';
import { type Choices, together, unavailable } from '../choices.ts';
import { RETINUE, RETINUE_LIMIT, type Slot } from './board.ts';
import { cardsIn, drawCount, ownOf, retinueSize, say, slotZone } from './state.ts';

const CROWD = 4;
const GATHER = '15.6.2';
const TITLES: Record<Slot, string> = { move: 'Move', delve: 'Battle then delve', recover: 'Move or recover' };
/** They either add cards or shift one, not both. */
type Gathering = 'open' | 'adding' | 'done';

/** Law 15.6. */
export const evening: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') {
      c.goto('open');
      return liveOffTheLand(c, seat);
    }
    const draw = drawCount(c, seat);
    if (f.step === 'draw') {
      c.pop();
      return drawAndDiscard(c, seat, draw, '15.6.3');
    }
    const step = f.step as Gathering;
    const { options, unavailable: missing } = together([
      step === 'done' ? { options: [], unavailable: [] } : adds(c, seat),
      step === 'open' ? { options: shifts(c, seat), unavailable: [] } : { options: [], unavailable: [] },
      sharedActions(c, seat),
    ]);
    if (options.length === 0 && handOf(c, seat).length === 0) return c.goto('draw');
    const then = `draw ${draw === 1 ? 'a card' : `${draw} cards`}`;
    c.ask({
      seat,
      kind: 'keepers.gather',
      lawRef: GATHER,
      prompt:
        step === 'open'
          ? `Add any number of cards to your Retinue, or shift one card in it. Then ${then}.`
          : step === 'adding'
            ? `Add more cards to your Retinue, or ${then}.`
            : `End your turn and ${then}.`,
      options: [...options, { id: 'end', action: 'end', label: 'End turn' }],
      unavailable: missing,
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return c.goto('draw');
    const to = slotIn(o.to);
    if (o.action === 'addToRetinue') {
      c.goto('adding');
      return giveCard(c, seat, subjectCard(o), slotZone(seat, to));
    }
    c.goto('done');
    const from = slotIn(o.from);
    if (o.subject === undefined) return say(c, seat, { type: 'retainerMoved', from, to });
    c.emit({ type: 'cardMoved', card: subjectCard(o), from: slotZone(seat, from), to: slotZone(seat, to) });
  },
};
function slotIn(place: Option['to']): Slot {
  const slot = RETINUE.find((x) => place?.at === 'pile' && place.pile === x);
  if (!slot) throw new Error('that is no column of the Retinue');
  return slot;
}

/** Law 15.6.1. */
function liveOffTheLand(c: Ctx, seat: Seat) {
  const crowded = clearingsOf(c).filter((at) => warriorsAt(c, at, seat) >= CROWD && mayChange(c, seat, at));
  if (crowded.length === 0) return;
  c.emit({ type: 'named', seat, name: 'Live Off the Land' });
  payPieces(
    c,
    crowded.map((at) => ({ seat, kind: 'warrior', name: 'warrior', count: 1, at })),
  );
}

function adds(g: Game, seat: Seat): Choices {
  if (retinueSize(g, seat) >= RETINUE_LIMIT)
    return unavailable('addToRetinue', `Your Retinue is full, with ${RETINUE_LIMIT} cards.`, GATHER);
  const options = RETINUE.flatMap((slot) => {
    const to = slotZone(seat, slot);
    return cardOptions(handOf(g, seat), 'addToRetinue', 'Add', { zone: 'hand', seat }, to).map((o) => ({
      ...o,
      id: `add:${slot}:${subjectCard(o)}`,
      label: `${o.label} to ${TITLES[slot]}`,
    }));
  });
  return { options, unavailable: [] };
}
const shifts = (g: Game, seat: Seat): Option[] =>
  RETINUE.flatMap((from) =>
    RETINUE.filter((to) => to !== from).flatMap((to) => {
      const places = { from: placeOf(slotZone(seat, from)), to: placeOf(slotZone(seat, to)) };
      const shift = (id: string, name: string): Option => ({
        id: `shift:${from}:${to}:${id}`,
        action: 'shiftRetinue',
        label: `Shift ${name}`,
        ...places,
      });
      return [
        ...(ownOf(g, seat).retainers[from] > 0 ? [shift('retainer', 'a Faithful Retainer')] : []),
        ...cardsIn(g, seat, from).map(
          (card): Option => ({ ...shift(card, getCard(card).name), subject: { type: 'card', card } }),
        ),
      ];
    }),
  );
