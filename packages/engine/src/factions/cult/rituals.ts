import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { CardId, ClearingId, Seat, Suit } from '../../core/types.ts';
import { discard, giveCard, subjectCard } from '../../rules/cards.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import { canPlace, clearingsOf, handOf, inSupply, ruledBy, suitsOf } from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { type Choices, orElse, together, unavailable } from '../choices.ts';
import { gardenName, gardensOf, ritualPoints } from './board.ts';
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
      const suit = getCard(card).suit as Suit;
      c.goto('act', { scored: [...(f.data as Day).scored, suit] } satisfies Day);
      const points = ritualPoints(c, seat, suit);
      discard(c, seat, card);
      return score(c, [{ seat, points, reason: `the ${suit} gardens` }]);
    }
    giveCard(c, seat, card, zoneOf(seat, REVEALED));
    takeRitual(c, seat, o);
  },
};

function takeRitual(c: Ctx, seat: Seat, o: Option) {
  if (o.action === 'sacrifice') return c.emit({ type: 'warriorsBoxed', seat, count: 1 });
  if (o.to?.at !== 'clearing') throw new Error(`${o.id} has no clearing`);
  const at = o.to.clearing;
  if (o.action === 'recruit') placePieces(c, seat, 'warrior', at);
  else placePieces(c, seat, gardenName(suitsOf(c, at)[0] as Suit), at);
}

/** Law 10.2.2: only the card's own suit. */
const matches = (g: Game, card: CardId, at: ClearingId) =>
  suitsOf(g, at).some((suit) => suit === getCard(card).suit);

/** Law 10.5.1 and 10.5.2, one option for each card and clearing. */
function placings(g: Game, seat: Seat, action: 'build' | 'recruit'): Choices {
  const building = action === 'build';
  const lawRef = building ? '10.5.1' : '10.5.2';
  const no = (reason: string) => unavailable(action, reason, lawRef);
  const piece = (at: ClearingId) => (building ? gardenName(suitsOf(g, at)[0] as Suit) : 'warrior');
  if (!building && inSupply(g, seat, 'warrior') === 0) return no('You have no warriors left in your supply.');
  const sites = (building ? ruledBy(g, seat) : clearingsOf(g)).filter(
    (at) => inSupply(g, seat, piece(at)) > 0 && canPlace(g, seat, piece(at), at),
  );
  if (sites.length === 0)
    return no(
      building ? 'No clearing you rule has room for a garden.' : 'There is nowhere you can place a warrior.',
    );
  const options = handOf(g, seat).flatMap((card) =>
    sites
      .filter((at) => matches(g, card, at))
      .map(
        (at): Option => ({
          id: `${action}:${at}:${card}`,
          action,
          label: `${building ? 'Build a garden' : 'Recruit'} with ${getCard(card).name}`,
          subject: { type: 'card', card },
          from: { at: 'hand', seat },
          to: inClearing(at),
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
    const { suit, name } = getCard(card);
    if (suit === 'bird' || scored.includes(suit)) return [];
    const points = ritualPoints(g, seat, suit);
    if (points === 0) return [];
    return [
      {
        id: `ritual:${card}`,
        action: 'ritual',
        label: `Score the ${suit} gardens with ${name}`,
        subject: { type: 'card', card },
        from: { at: 'hand', seat },
        to: { at: 'discard' },
        points,
      },
    ];
  });
  return orElse(options, () => {
    const held = handOf(g, seat).flatMap((card) => {
      const { suit } = getCard(card);
      return suit === 'bird' ? [] : [suit];
    });
    const why = held.some((suit) => scored.includes(suit))
      ? 'You can score each suit once per turn.'
      : held.some((suit) => gardensOf(g, seat, suit) > 0)
        ? 'You need at least 2 gardens of a suit to score points for it.'
        : 'You have no card that matches your gardens on the map. Birds are not wild here.';
    return unavailable('ritual', why, '10.5.3');
  });
}

/** Law 10.5.4. */
function sacrifices(g: Game, seat: Seat): Choices {
  const no = (reason: string) => unavailable('sacrifice', reason, '10.5.4');
  if (inSupply(g, seat, 'warrior') === 0) return no('You have no warriors left in your supply.');
  const options = handOf(g, seat)
    .filter((card) => getCard(card).suit === 'bird')
    .map(
      (card): Option => ({
        id: `sacrifice:${card}`,
        action: 'sacrifice',
        label: `Gain an acolyte with ${getCard(card).name}`,
        subject: { type: 'card', card },
        from: { at: 'hand', seat },
        to: { at: 'pile', seat, pile: REVEALED },
      }),
    );
  return orElse(options, () => no('You have no bird card.'));
}
