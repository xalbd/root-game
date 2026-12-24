import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { CardId, CardSuit, ClearingId, Seat, Suit } from '../../core/types.ts';
import { consequence, helperNote, reveal, spend, subjectCard } from '../../rules/cards.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { canPlace, clearingsOf, handOf, inSupply, isWild, ruledBy, suitsOf } from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { type Choices, orElse, together, unavailable } from '../choices.ts';
import { gardenName, gardensOf, ritualPoints, SUITS } from './board.ts';
import { REVEALED, zoneOf } from './state.ts';

/** Suits already used to score this turn (Law 10.5.3). */
type Day = { scored: Suit[] };

/** Law 10.5. */
export const daylight: FrameHandler = {
  enter(c, f) {
    if (f.step === 'start') return c.goto('act', { scored: [] } satisfies Day);
    const { seat } = c.s.turn;
    const { options, unavailable: missing } = together([
      placings(c, seat, 'build'),
      placings(c, seat, 'recruit'),
      scorings(c, seat, (f.data as Day).scored),
      sacrifices(c, seat),
      sharedActions(c, seat),
    ]);
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '10.5',
      prompt:
        'Reveal cards for rituals, one card for each. They come back in Evening, except those you score.',
      options: [...options, { id: 'end', action: 'end', label: 'Go to Evening' }],
      unavailable: missing,
    });
  },
  answer(c, f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return c.pop();
    const card = subjectCard(o);
    if (o.action === 'ritual') {
      const suit = SUITS.find((x) => o.id.startsWith(`ritual:${x}:`)) as Suit;
      c.goto('act', { scored: [...(f.data as Day).scored, suit] } satisfies Day);
      const points = ritualPoints(c, seat, suit);
      spend(c, seat, card, [suit]);
      return score(c, [{ seat, points, reason: `the ${suit} gardens` }]);
    }
    const suits: CardSuit[] = o.to?.at === 'clearing' ? suitsOf(c, o.to.clearing) : ['bird'];
    reveal(c, seat, card, suits, zoneOf(seat, REVEALED));
    takeRitual(c, seat, o);
  },
};

function takeRitual(c: Ctx, seat: Seat, o: Option) {
  if (o.action === 'sacrifice') return c.emit({ type: 'warriorsBoxed', seat, count: 1 });
  if (o.to?.at !== 'clearing') throw new Error(`${o.id} has no clearing`);
  const at = o.to.clearing;
  if (o.action === 'recruit') placePieces(c, seat, 'warrior', at);
  else placePieces(c, seat, gardenName(SUITS.find((x) => o.id.endsWith(`:${x}`)) ?? plantable(c, at)[0]), at);
}
/** The suits of gardens that match this clearing now. More than one only in the Lost City. */
const plantable = (g: Game, at: ClearingId) =>
  SUITS.filter((x) => suitsOf(g, at).includes(x)) as [Suit, ...Suit[]];

/** Law 10.2.2: only the card's own suit, unless it is a frog that counts as another. */
const matches = (g: Game, card: CardId, at: ClearingId) =>
  suitsOf(g, at).some((suit) => suit === getCard(card).suit) || isWild(g, card);

/** Law 10.5.1 and 10.5.2, one option for each card and clearing. */
function placings(g: Game, seat: Seat, action: 'build' | 'recruit'): Choices {
  const building = action === 'build';
  const lawRef = building ? '10.5.1' : '10.5.2';
  const no = (reason: string) => unavailable(action, reason, lawRef);
  if (!building && inSupply(g, seat, 'warrior') === 0) return no('You have no warriors left in your supply.');
  // 16.2.1.1: a garden needs its suit, which can be covered.
  const sites = building
    ? ruledBy(g, seat).flatMap((at) =>
        plantable(g, at)
          .filter(
            (suit) => inSupply(g, seat, gardenName(suit)) > 0 && canPlace(g, seat, gardenName(suit), at),
          )
          .map((suit) => ({ at, suit, isOne: plantable(g, at).length > 1 })),
      )
    : clearingsOf(g)
        .filter((at) => canPlace(g, seat, 'warrior', at))
        .map((at) => ({ at, suit: null, isOne: false }));
  if (sites.length === 0)
    return no(
      building ? 'No clearing you rule has room for a garden.' : 'There is nowhere you can place a warrior.',
    );
  const options = handOf(g, seat).flatMap((card) =>
    sites
      .filter(({ at }) => matches(g, card, at))
      .map(
        ({ at, suit, isOne }): Option => ({
          id: `${action}:${at}:${card}${isOne ? `:${suit}` : ''}`,
          action,
          ...(isOne && { note: `${suit} garden` }),
          label: `${building ? 'Build a garden' : 'Recruit'} with ${getCard(card).name}`,
          subject: { type: 'card', card },
          from: { at: 'hand', seat },
          to: inClearing(at),
          ...consequence(helperNote(g, seat, card, suitsOf(g, at))),
        }),
      ),
  );
  return orElse(options, () =>
    no(
      building
        ? 'You have no card that matches a clearing you rule with room for a garden. Birds are not wild here.'
        : 'You have no fox, rabbit or mouse card. Birds are not wild here.',
    ),
  );
}

/** Law 10.5.3. */
function scorings(g: Game, seat: Seat, scored: Suit[]): Choices {
  const options = handOf(g, seat).flatMap((card): Option[] => {
    const { suit: own, name } = getCard(card);
    const suits = SUITS.filter((suit) => suit === own || isWild(g, card));
    return suits
      .filter((suit) => !scored.includes(suit) && gardensOf(g, seat, suit) > 0)
      .map((suit) => ({
        id: `ritual:${suit}:${card}`,
        action: 'ritual',
        label: `Score the ${suit} gardens with ${name}`,
        subject: { type: 'card', card },
        from: { at: 'hand', seat },
        to: { at: 'discard' },
        // With one garden it scores nothing, but the card still joins the Lost Souls.
        points: ritualPoints(g, seat, suit),
        ...consequence(helperNote(g, seat, card, [suit])),
      }));
  });
  return orElse(options, () => {
    const held = handOf(g, seat).map((card) => getCard(card).suit);
    const why = scored.some((suit) => held.includes(suit))
      ? 'You can score each suit once per turn.'
      : 'You have no card that matches your gardens on the map. Birds are not wild here.';
    return unavailable('ritual', why, '10.5.3');
  });
}

/** Law 10.5.4. */
function sacrifices(g: Game, seat: Seat): Choices {
  const no = (reason: string) => unavailable('sacrifice', reason, '10.5.4');
  if (inSupply(g, seat, 'warrior') === 0) return no('You have no warriors left in your supply.');
  const options = handOf(g, seat)
    .filter((card) => getCard(card).suit === 'bird' || isWild(g, card))
    .map(
      (card): Option => ({
        id: `sacrifice:${card}`,
        action: 'sacrifice',
        label: `Gain an acolyte with ${getCard(card).name}`,
        subject: { type: 'card', card },
        from: { at: 'hand', seat },
        to: { at: 'pile', seat, pile: REVEALED },
        ...consequence(helperNote(g, seat, card, ['bird'])),
      }),
    );
  return orElse(options, () => no('You have no bird card.'));
}
