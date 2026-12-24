import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, ClearingSuit, Seat } from '../../core/types.ts';
import { consequence, helperNote, spend } from '../../rules/cards.ts';
import { craftCard, craftOptions } from '../../rules/craft.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { canPlace, clearingsOf, handOf, inSupply, matchesSuit, suitsOf } from '../../rules/queries.ts';
import { type Choices, orElse, together, unavailable } from '../choices.ts';
import { musterIn } from '../muster.ts';
import { flipOptions, takeFlip } from './flip.ts';

const RECRUIT = '13.4.3';
const SUITS: ClearingSuit[] = ['fox', 'rabbit', 'mouse', 'frog'];

/** Law 13.4: three steps in one menu. Whatever belongs to a later step ends those before it. */
export const birdsong: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const isCrafting = f.step === 'start';
    const craft = isCrafting ? craftOptions(c, seat) : { options: [], unavailable: [] };
    const flip = flipOptions(c, seat);
    const recruit = recruitOptions(c, seat);
    const shared = sharedActions(c, seat);
    // Everyone can see that there is nothing to do.
    if (handOf(c, seat).length === 0 && flip.options.length === 0 && shared.options.length === 0)
      return c.pop();
    const no = [
      ...(craft.options.length > 0 ? ['You can no longer craft this turn.'] : []),
      ...(flip.options.length > 0 ? ['You can no longer flip plots this turn.'] : []),
    ];
    const { options, unavailable: missing } = together([
      craft,
      warned(flip, no.slice(0, craft.options.length > 0 ? 1 : 0)),
      warned(recruit, no),
      shared,
    ]);
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: isCrafting ? '13.4' : '13.4.2',
      prompt: isCrafting
        ? 'Craft, then flip plots, then recruit once, or go on.'
        : 'Flip more plots, then recruit once, or go on.',
      options: [...options, { id: 'end', action: 'end', label: 'Go to Daylight' }],
      unavailable: missing,
    });
  },
  answer(c, _f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    switch (o.action) {
      case 'end':
        return c.pop();
      case 'flip':
        c.goto('flip');
        return takeFlip(c, seat, o);
      case 'recruit':
        c.pop();
        return takeRecruit(c, seat, o);
      default:
        return craftCard(c, seat, o);
    }
  },
};
const warned = ({ options, unavailable: missing }: Choices, more: string[]): Choices => ({
  options: options.map((o) =>
    more.length > 0 ? { ...o, consequences: [...(o.consequences ?? []), ...more] } : o,
  ),
  unavailable: missing,
});

const placesOf = (g: Game, seat: Seat, suit: ClearingSuit): ClearingId[] =>
  clearingsOf(g).filter((at) => suitsOf(g, at).includes(suit) && canPlace(g, seat, 'warrior', at));

/** Law 13.4.3. A bird card can go to any one suit. */
function recruitOptions(g: Game, seat: Seat): Choices {
  if (inSupply(g, seat, 'warrior') === 0)
    return unavailable('recruit', 'You have no warriors left in your supply.', RECRUIT);
  const options = handOf(g, seat).flatMap((card) =>
    SUITS.filter((suit) => matchesSuit(g, card, suit) && placesOf(g, seat, suit).length > 0).map(
      (suit): Option => ({
        id: `recruit:${suit}:${card}`,
        action: 'recruit',
        label: `Recruit in ${suit} clearings`,
        card,
        ...(getCard(card).suit !== suit && { note: `${suit} clearings` }),
        ...consequence(helperNote(g, seat, card, [suit])),
      }),
    ),
  );
  return orElse(options, () => unavailable('recruit', 'You have no card to spend.', RECRUIT));
}
function takeRecruit(c: Ctx, seat: Seat, o: Option) {
  const suit = SUITS.find((x) => o.id.startsWith(`recruit:${x}:`));
  if (!suit || !o.card) throw new Error(`${o.id} recruits nobody`);
  const places = Object.fromEntries(placesOf(c, seat, suit).map((at) => [at, 1]));
  musterIn(c, 'corvid.muster', { seat, places, lawRef: RECRUIT });
  spend(c, seat, o.card, [suit]);
}
