import { getCard } from '../content/index.ts';
import type { Option } from '../core/decisions.ts';
import type { FrameHandler, Game, LandmarkModule } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { battleOptions, takeBattle } from '../rules/actions.ts';
import { consequence, helperNote, spend, subjectCard } from '../rules/cards.ts';
import { inClearing, placePieces } from '../rules/pieces.ts';
import {
  canPlace,
  clearingsOf,
  handOf,
  inSupply,
  isEnemy,
  isPresent,
  matchesSuit,
  partiesOf,
  suitsOf,
} from '../rules/queries.ts';
import { landmarkAt } from './place.ts';

const ID = 'rabbittown';

/** One for each other rabbit clearing with this seat's pieces, as far as there are any. */
function arrivals(g: Game, seat: Seat, at: ClearingId): number {
  if (g.rules.factions[g.s.seats[seat]?.faction ?? '']?.pieces.warrior === undefined) return 0;
  if (!canPlace(g, seat, 'warrior', at)) return 0;
  const others = clearingsOf(g).filter(
    (x) => x !== at && suitsOf(g, x).includes('rabbit') && isPresent(g, x, seat),
  );
  return Math.min(others.length, inSupply(g, seat, 'warrior'));
}

/** Then they must battle there, if there is anyone to battle. */
const muster: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    const at = landmarkAt(c, ID);
    const options = f.step === 'battle' ? battleOptions(c, seat, (x) => x === at) : [];
    if (options.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'landmark.rabbittown',
      lawRef: '24',
      prompt: 'Rabbittown: you must battle there now.',
      options,
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    c.goto('over');
    takeBattle(c, seat, o);
  },
};

export const rabbittown: LandmarkModule = {
  id: ID,
  hooks: {
    phaseAction: {
      phase: 'daylight',
      at: 'menu',
      options(g, { seat }) {
        const at = landmarkAt(g, ID);
        if (at === undefined) return [];
        const count = arrivals(g, seat, at);
        // Without warriors to place there is still the battle.
        if (count === 0 && battleOptions(g, seat, (x) => x === at).length === 0) return [];
        const isEmpty = !partiesOf(g).some((x) => isEnemy(g, seat, x) && isPresent(g, at, x));
        const what =
          count === 0
            ? 'battle'
            : `place ${count === 1 ? '1 warrior' : `${count} warriors`}${isEmpty ? '' : ' and battle'}`;
        const cards = handOf(g, seat).filter((card) => matchesSuit(g, card, 'rabbit'));
        const [only, another] = cards;
        const label = `spend ${only && !another ? getCard(only).name : 'a card'} to ${what}`;
        return cards.map(
          (card): Option => ({
            id: card,
            action: 'muster',
            label,
            subject: { type: 'card', card },
            from: { at: 'hand', seat },
            to: inClearing(at),
            ...consequence(helperNote(g, seat, card, ['rabbit'])),
          }),
        );
      },
      use(c, { seat }, o) {
        const at = landmarkAt(c, ID) as ClearingId;
        const count = arrivals(c, seat, at);
        c.push('landmark.rabbittown', 'battle', { seat });
        spend(c, seat, subjectCard(o), ['rabbit']);
        if (count > 0) placePieces(c, seat, 'warrior', at, count);
      },
    },
  },
  frames: { 'landmark.rabbittown': muster },
};
