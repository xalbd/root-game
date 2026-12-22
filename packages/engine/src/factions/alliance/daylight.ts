import type { FrameHandler, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { cardOptions, discard, giveCard, subjectCard } from '../../rules/cards.ts';
import { craftCard, craftOptions } from '../../rules/craft.ts';
import { seatOf } from '../../rules/hooks.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { handOf, inSupply, matchesClearing } from '../../rules/queries.ts';
import { basesOf } from './board.ts';
import { type Choices, orElse, together, unavailable } from './choices.ts';
import { trainOfficer } from './revolt.ts';
import { gainZone, isFull } from './supporters.ts';

/** Law 8.5: in any order and number. */
export const daylight: FrameHandler = {
  enter(c) {
    const { seat } = c.s.turn;
    const { options, unavailable: missing } = together([
      craftOptions(c, seat),
      mobilizeChoices(c, seat),
      trainChoices(c, seat),
      sharedActions(c, seat),
    ]);
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '8.5',
      prompt:
        'Craft, mobilize and train, as often as you can.' +
        (seatOf(c, seat).boxed > 0 ? '' : ' Without officers, all you do in Evening is draw cards.'),
      options: [...options, { id: 'end', action: 'end', label: 'Go to Evening' }],
      unavailable: missing,
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    switch (o.action) {
      case 'end':
        return c.pop();
      case 'craft':
        return craftCard(c, seat, o);
      case 'mobilize':
        return giveCard(c, seat, subjectCard(o), gainZone(c, seat));
      case 'train':
        discard(c, seat, subjectCard(o));
        return trainOfficer(c, seat);
      default:
        throw new Error(`unknown action ${o.id}`);
    }
  },
};

/** Law 8.5.2. Also with a full stack: the Law says what happens then, and doesn't forbid it (8.2.3.1). */
function mobilizeChoices(g: Game, seat: Seat): Choices {
  const hand = { zone: 'hand', seat } as const;
  const options = cardOptions(handOf(g, seat), 'mobilize', 'Mobilize', hand, gainZone(g, seat));
  const note = isFull(g, seat) ? ' (your stack is full, so it is discarded)' : '';
  return orElse(
    options.map((o) => ({ ...o, label: `${o.label}${note}` })),
    () => unavailable('mobilize', 'You have no cards in your hand.', '8.5.2'),
  );
}

/** Law 8.5.3. */
function trainChoices(g: Game, seat: Seat): Choices {
  const no = (reason: string) => unavailable('train', reason, '8.5.3');
  const bases = basesOf(g, seat);
  if (bases.length === 0) return no('You have no base on the map.');
  if (inSupply(g, seat, 'warrior') === 0) return no('You have no warriors left in your supply.');
  const cards = handOf(g, seat).filter((card) => bases.some((at) => matchesClearing(g, card, at)));
  const options = cardOptions(
    cards,
    'train',
    'Train an officer with',
    { zone: 'hand', seat },
    {
      zone: 'discard',
    },
  );
  return orElse(options, () => no('You have no card that matches the clearing of one of your bases.'));
}
