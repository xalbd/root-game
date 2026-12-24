import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { CardId, Seat } from '../../core/types.ts';
import { cardOptions, drawAndDiscard, drawCards, subjectCard } from '../../rules/cards.ts';
import { craftCard, craftOptions } from '../../rules/craft.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { inClearing, payPieces } from '../../rules/pieces.ts';
import { clearingsOf, doesRule, handOf, isEnemy, rulerOf } from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { together } from '../choices.ts';
import {
  assembliesOf,
  CLOSED,
  cardsShowing,
  GOVERNING,
  governingOf,
  isGoverning,
  pointsAhead,
  pointsNow,
} from './board.ts';
import { convenings, takeConvening } from './convene.ts';
import { revealedOf, revealedZone, turn } from './state.ts';

/** Law 17.5.1. Dominance cards need a menu (3.3.1). */
export const daylight: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') {
      const asleep = governingOf(c, seat).filter((at) => {
        const ruler = rulerOf(c, at);
        return ruler !== null && isEnemy(c, seat, ruler);
      });
      if (asleep.length > 0) c.emit({ type: 'named', seat, name: 'Sleep' });
      for (const at of asleep) turn(c, seat, at, CLOSED);
      return c.goto('act');
    }
    const shared = sharedActions(c, seat);
    // Anything else would tell the others about dominance cards.
    if (handOf(c, seat).length === 0 && shared.options.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '17.5',
      prompt: 'Your people sleep in Daylight. Go on to Evening.',
      options: [...shared.options, { id: 'end', action: 'end', label: 'Go to Evening' }],
      unavailable: shared.unavailable,
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (!takeShared(c, seat, o, param)) c.pop();
  },
};

/** Law 17.6. Each step names the next one. */
export const evening: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    switch (f.step) {
      case 'start':
        return convene(c, seat);
      case 'returned':
        return askForConvening(c, seat, f.data as CardId);
      case 'inspire':
      case 'crafted':
        return inspire(c, seat, f.step === 'crafted');
      case 'adjourn':
        return adjourn(c, seat);
      default:
        return oversee(c, seat);
    }
  },
  answer(c, f, { seat }, o, param) {
    if (f.step === 'returned') {
      const card = f.data as CardId;
      c.goto('start', null);
      if (o.action !== 'back') takeConvening(c, seat, card, o);
      return;
    }
    if (takeShared(c, seat, o, param)) return;
    switch (o.action) {
      case 'return':
        return c.goto('returned', subjectCard(o));
      case 'returnAll':
        for (const card of [...revealedOf(c, seat)])
          c.emit({ type: 'cardMoved', card, from: revealedZone(seat), to: { zone: 'hand', seat } });
        return c.goto('inspire');
      case 'craft':
        c.goto('crafted');
        return craftCard(c, seat, o);
      case 'draw':
        c.emit({ type: 'named', seat, name: 'Inspire' });
        drawCards(c, seat, cardsShowing(c, seat));
        return c.goto('adjourn');
      case 'remove':
        if (o.from?.at !== 'clearing') throw new Error(`${o.id} is no clearing`);
        return payPieces(c, [
          {
            seat,
            kind: 'token',
            name: isGoverning(c, seat, o.from.clearing) ? GOVERNING : CLOSED,
            count: 1,
            at: o.from.clearing,
          },
        ]);
      default:
        return c.goto(f.step === 'adjourn' ? 'oversee' : 'adjourn');
    }
  },
};

/** Law 17.6.1. */
function convene(c: Ctx, seat: Seat) {
  const cards = revealedOf(c, seat);
  if (cards.length === 0) return c.goto('inspire');
  const shared = sharedActions(c, seat);
  c.ask({
    seat,
    kind: 'council.convene',
    lawRef: '17.6.1',
    prompt: 'Return your revealed cards one by one. Each may do something at an assembly.',
    options: [
      ...cardOptions(cards, 'return', 'Return', revealedZone(seat), { zone: 'hand', seat }),
      ...shared.options,
      { id: 'all', action: 'returnAll', label: 'Return all and do nothing with them' },
    ],
    unavailable: shared.unavailable,
  });
}
function askForConvening(c: Ctx, seat: Seat, card: CardId) {
  const { options, unavailable } = convenings(c, seat, card);
  const { name, suit } = getCard(card);
  c.ask({
    seat,
    kind: 'council.returned',
    lawRef: '17.6.1',
    prompt:
      suit === 'bird'
        ? `${name} comes back to your hand. Empower an assembly with it?`
        : `${name} comes back to your hand. Banish or agitate at an assembly of its suit?`,
    options: [
      ...options.map((o) => ({ ...o, card })),
      { id: 'nothing', action: 'nothing', label: 'Only return it' },
      { id: 'back', action: 'back', label: 'Choose another card' },
    ],
    unavailable,
  });
}

/** Law 17.6.2. */
function inspire(c: Ctx, seat: Seat, hasCrafted: boolean) {
  const cards = cardsShowing(c, seat);
  const crafts = craftOptions(c, seat);
  const { options, unavailable } = together([crafts, sharedActions(c, seat)]);
  const draws = !hasCrafted && cards > 0;
  // Everyone can see that there is nothing to choose.
  if (handOf(c, seat).length === 0 && options.length === 0) {
    if (draws) {
      c.emit({ type: 'named', seat, name: 'Inspire' });
      drawCards(c, seat, cards);
    }
    return c.goto('adjourn');
  }
  const drawn = cards === 1 ? 'a card' : `${cards} cards`;
  const end: Option = draws
    ? { id: 'draw', action: 'draw', label: `Draw ${drawn}` }
    : { id: 'end', action: 'end', label: hasCrafted ? 'Craft no more' : 'Craft nothing' };
  c.ask({
    seat,
    kind: 'turn.action',
    lawRef: '17.6.2',
    prompt: draws
      ? `Craft with your assemblies, or draw ${drawn} instead.`
      : hasCrafted
        ? 'Craft more with your assemblies, or go on.'
        : 'Craft with your assemblies, or go on. Your Assemblies track shows no cards to draw yet.',
    options: [...options, end],
    unavailable,
  });
}

/** Law 17.6.3. */
function adjourn(c: Ctx, seat: Seat) {
  const places = clearingsOf(c).filter((at) => assembliesOf(c, seat).includes(at));
  const shared = sharedActions(c, seat);
  if (places.length === 0 && shared.options.length === 0) return c.goto('oversee');
  const points = pointsAhead(c, seat);
  c.ask({
    seat,
    kind: 'council.adjourn',
    lawRef: '17.6.3',
    prompt: 'Remove any assemblies you like. Then those you rule turn to governing, and you score.',
    options: [
      ...places.map(
        (at): Option => ({
          id: `remove:${at}`,
          action: 'remove',
          label: 'Remove this assembly',
          subject: {
            type: 'piece',
            seat,
            kind: 'token',
            name: isGoverning(c, seat, at) ? GOVERNING : CLOSED,
          },
          from: inClearing(at),
          to: { at: 'supply', seat },
        }),
      ),
      ...shared.options,
      { id: 'end', action: 'end', label: 'Oversee and end turn', ...(points > 0 && { points }) },
    ],
    unavailable: shared.unavailable,
  });
}

/** The rest of Law 17.6.3, then 17.6.4 and 17.6.5. */
function oversee(c: Ctx, seat: Seat) {
  for (const at of assembliesOf(c, seat)) if (doesRule(c, seat, at)) turn(c, seat, at, GOVERNING);
  score(c, [{ seat, points: pointsNow(c, seat), reason: 'overseeing with governing assemblies' }]);
  c.pop();
  drawAndDiscard(c, seat, 1, '17.6.5');
}
