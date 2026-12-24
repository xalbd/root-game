import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { CardId, ClearingId, Seat } from '../../core/types.ts';
import { banishOptions, takeBanish } from '../../rules/actions.ts';
import { discard } from '../../rules/cards.ts';
import { inClearing, payPieces } from '../../rules/pieces.ts';
import { doesRule, matchesClearing, placeName, warriorsAt } from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { type Choices, orElse, together, unavailable } from '../choices.ts';
import { assembliesOf, CLOSED, GOVERNING, isGoverning } from './board.ts';
import { gainLoyalists, roomFor } from './loyalists.ts';
import { revealedZone, say, turn } from './state.ts';

const LAW = { banish: '17.6.1.1', agitate: '17.6.1.2', empower: '17.6.1.3' };

/** Law 17.6.1: what a card that comes back lets them do. */
export function convenings(g: Game, seat: Seat, card: CardId): Choices {
  const isBird = getCard(card).suit === 'bird';
  const places = assembliesOf(g, seat).filter((at) => isBird || matchesClearing(g, card, at));
  if (isBird) return empowerments(g, seat, places);
  if (places.length === 0) return unavailable('agitate', 'You have no assembly of its suit.', LAW.agitate);
  return together([
    orElse(
      banishOptions(g, seat, (at) => places.includes(at)),
      () => unavailable('banish', 'You share no assembly of its suit with enemy warriors.', LAW.banish),
    ),
    {
      options: places.map(
        (at): Option => ({
          id: `agitate:${at}`,
          action: 'agitate',
          label: 'Agitate',
          subject: {
            type: 'piece',
            seat,
            kind: 'token',
            name: isGoverning(g, seat, at) ? GOVERNING : CLOSED,
          },
          to: inClearing(at),
          consequences: [
            'You spend the card.',
            ...(roomFor(g, seat) > 0 ? ['You gain a Loyalist.'] : []),
            ...(isGoverning(g, seat, at) ? [] : ['The assembly turns to governing.']),
          ],
        }),
      ),
      unavailable: [],
    },
  ]);
}

/** Without warriors there is nobody to remove, and nothing to gain (Law 17.6.1.3). */
function empowerments(g: Game, seat: Seat, places: ClearingId[]): Choices {
  const options = places
    .filter((at) => warriorsAt(g, at, seat) > 0)
    .map(
      (at): Option => ({
        id: `empower:${at}`,
        action: 'empower',
        label: 'Empower',
        subject: { type: 'warrior', seat },
        to: inClearing(at),
        consequences: [
          'You roll a die and remove that many of your warriors there. Then they become Loyalists, or you score 1 point if you still rule.',
        ],
      }),
    );
  return orElse(options, () => unavailable('empower', 'You have no warriors at an assembly.', LAW.empower));
}

export function takeConvening(c: Ctx, seat: Seat, card: CardId, o: Option) {
  c.emit({ type: 'cardMoved', card, from: revealedZone(seat), to: { zone: 'hand', seat } });
  if (o.action === 'banish') return takeBanish(c, seat, o);
  if (o.to?.at !== 'clearing') return;
  const at = o.to.clearing;
  if (o.action === 'agitate') {
    c.emit({ type: 'named', seat, name: 'Agitate' });
    discard(c, seat, card);
    gainLoyalists(c, seat, 1);
    return turn(c, seat, at, GOVERNING);
  }
  const die = c.random(4);
  const removed = Math.min(die, warriorsAt(c, at, seat));
  say(c, seat, { type: 'empowered', at, die, removed });
  c.push('council.empowered', 'reward', { at, removed } satisfies Empowered);
  payPieces(c, [{ seat, kind: 'warrior', name: 'warrior', count: removed, at }]);
}

type Empowered = { at: ClearingId; removed: number };
/** Law 17.6.1.3: whichever of the two is possible, or a choice. */
export const empowered: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const { at, removed } = f.data as Empowered;
    const gained = Math.min(removed, roomFor(c, seat));
    const rules = doesRule(c, seat, at);
    if (gained === 0 || !rules) {
      c.pop();
      return rules ? reward(c, seat) : gainLoyalists(c, seat, gained);
    }
    c.ask({
      seat,
      kind: 'council.empowered',
      lawRef: LAW.empower,
      prompt: `You removed ${removed === 1 ? 'a warrior' : `${removed} warriors`} and still rule ${placeName(c, at)}.`,
      options: [
        { id: 'score', action: 'score', label: 'Score 1 point', points: 1 },
        {
          id: 'gain',
          action: 'gainLoyalist',
          label: gained === 1 ? 'Gain a Loyalist' : `Gain ${gained} Loyalists`,
        },
      ],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o) {
    c.pop();
    if (o.action === 'score') return reward(c, seat);
    gainLoyalists(c, seat, (f.data as Empowered).removed);
  },
};
const reward = (c: Ctx, seat: Seat) => score(c, [{ seat, points: 1, reason: 'empowering an assembly' }]);
