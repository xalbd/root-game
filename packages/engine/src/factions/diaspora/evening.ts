import { getCard } from '../../content/index.ts';
import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { battleOptions, takeBattle } from '../../rules/actions.ts';
import { consequence, drawAndDiscard, helperNote, spend } from '../../rules/cards.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { handOf, matchesSuit } from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { drawCount, isMilitant, pointsBySuit, SUITS } from './board.ts';

const LAW = { retaliate: '16.6.1', integrate: '16.6.2', draw: '16.6.3' };
/** Militant enclaves where they have battled in this step. */
type Night = { fought: ClearingId[] };

/** Law 16.6. */
export const evening: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'start') return c.goto('retaliate', { fought: [] } satisfies Night);
    if (f.step === 'retaliate') return retaliate(c, seat, (f.data as Night).fought);
    if (f.step === 'integrate') return integrate(c, seat);
    c.pop();
    drawAndDiscard(c, seat, drawCount(c, seat), LAW.draw);
  },
  answer(c, f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'battle') {
      if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no clearing`);
      const { fought } = f.data as Night;
      c.goto('retaliate', { fought: [...fought, o.to.clearing] } satisfies Night);
      c.emit({ type: 'named', seat, name: 'Retaliate' });
      return takeBattle(c, seat, o);
    }
    c.goto('draw', null);
    if (o.action !== 'integrate') return;
    const suit = SUITS.find((x) => o.id.startsWith(`integrate:${x}:`));
    if (!suit || !o.card) throw new Error(`${o.id} integrates nothing`);
    const points = pointsBySuit(c, seat)[suit];
    c.emit({ type: 'named', seat, name: 'Integrate' });
    spend(c, seat, o.card, [suit]);
    score(c, [{ seat, points, reason: `Peaceful enclaves in ${suit} clearings` }]);
  },
};

/** Law 16.6.1. Asked again after each battle, because it can bring enemies to another enclave. */
function retaliate(c: Ctx, seat: Seat, fought: ClearingId[]) {
  const battles = battleOptions(c, seat, (at) => isMilitant(c, seat, at) && !fought.includes(at));
  if (battles.length === 0) return c.goto('integrate', null);
  const shared = sharedActions(c, seat);
  const places = new Set(battles.map((o) => o.to?.at === 'clearing' && o.to.clearing)).size;
  c.ask({
    seat,
    kind: 'diaspora.retaliate',
    lawRef: LAW.retaliate,
    prompt:
      places === 1
        ? 'Retaliate: you must battle at your Militant enclave.'
        : `Retaliate: you must battle once at each of ${places} Militant enclaves, in any order.`,
    options: [...battles, ...shared.options],
    unavailable: shared.unavailable,
  });
}

/** Law 16.6.2. */
function integrate(c: Ctx, seat: Seat) {
  const points = pointsBySuit(c, seat);
  const open = SUITS.filter((suit) => points[suit] > 0);
  const shared = sharedActions(c, seat);
  const canScore = open.length > 0 && handOf(c, seat).length > 0;
  if (!canScore && shared.options.length === 0) return c.goto('draw');
  const options = handOf(c, seat).flatMap((card) =>
    open
      .filter((suit) => matchesSuit(c, card, suit))
      .map(
        (suit): Option => ({
          id: `integrate:${suit}:${card}`,
          action: 'integrate',
          label: `Integrate in ${suit} clearings`,
          card,
          points: points[suit],
          ...(getCard(card).suit !== suit && { note: `${suit} clearings` }),
          ...consequence(helperNote(c, seat, card, [suit])),
        }),
      ),
  );
  c.ask({
    seat,
    kind: 'turn.action',
    lawRef: LAW.integrate,
    prompt: 'Spend a card to score a point for each Peaceful enclave of its suit. Frogs score nothing.',
    options: [...options, ...shared.options, { id: 'end', action: 'end', label: 'Draw and end turn' }],
    unavailable: [
      ...(options.length === 0
        ? [
            {
              action: 'integrate',
              reason: 'You have no card that matches a clearing with a Peaceful enclave.',
              lawRef: LAW.integrate,
            },
          ]
        : []),
      ...shared.unavailable,
    ],
  });
}
