import type { FrameHandler, Game, Removal, Trigger } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { askForCard, discard, subjectCard } from '../../rules/cards.ts';
import { placePieces } from '../../rules/pieces.ts';
import { handOf, matchesClearing, suitsOf } from '../../rules/queries.ts';
import { keepOf } from './board.ts';

type Wounded = { at: ClearingId; count: number };
type Hospitals = { seat: Seat; wounded: Wounded[] };

/**
 * Law 6.2.3, for any removal. One trigger for all clearings, since their order matters to nobody else. It comes with
 * the keep and any card in hand, both public, so that it doesn't tell whether a card fits.
 */
export function hospitalTriggers(g: Game, seat: Seat, { cause, pieces }: Removal): Trigger[] {
  if (keepOf(g, seat) === undefined) return [];
  // An effect they paid for may still draw them a card, as Tax Collector does.
  if (handOf(g, seat).length === 0 && cause !== 'cost') return [];
  const lost = pieces.filter((p) => p.seat === seat && p.kind === 'warrior');
  if (lost.length === 0) return [];
  const wounded = [...Map.groupBy(lost, (p) => p.at)]
    .map(([at, groups]): Wounded => ({ at, count: groups.reduce((n, p) => n + p.count, 0) }))
    .sort((a, b) => b.count - a.count);
  const data: Hospitals = { seat, wounded };
  return [{ because: seat, kind: 'marquise.hospitals', step: 'next', data, label: 'Field Hospitals' }];
}

export const hospitals: FrameHandler = {
  enter(c, f) {
    const { seat, wounded } = f.data as Hospitals;
    const [now, ...later] = wounded;
    if (!now || keepOf(c, seat) === undefined) return c.pop();
    const suits = suitsOf(c, now.at).join(' or ');
    const rest = later.map((w) => `${w.count} from ${placeName(c, w.at)}`).join(', ');
    const asked = askForCard(c, {
      seat,
      kind: 'marquise.hospitals',
      lawRef: '6.2.3',
      prompt:
        `You lost ${warriors(now.count)} in ${placeName(c, now.at)}. ` +
        `Spend a ${suits} or bird card to put ${now.count === 1 ? 'it' : 'them'} at your keep?` +
        (rest && ` You will be asked about these next: ${rest}.`),
      action: 'heal',
      verb: 'Spend',
      to: { zone: 'discard' },
      fits: (card) => matchesClearing(c, card, now.at),
      decline: "Don't use Field Hospitals",
      none: `You have no ${suits} or bird card.`,
    });
    if (!asked) c.pop();
  },
  answer(c, f, _d, o) {
    const { seat, wounded } = f.data as Hospitals;
    const [now, ...later] = wounded;
    c.goto('next', { seat, wounded: later } satisfies Hospitals);
    const keep = keepOf(c, seat);
    if (o.action === 'decline' || !now || keep === undefined) return;
    discard(c, seat, subjectCard(o));
    placePieces(c, seat, 'warrior', keep, now.count);
  },
};

const warriors = (n: number) => (n === 1 ? '1 warrior' : `${n} warriors`);
/** "Mouse 5", as on the board. */
function placeName(g: Game, at: ClearingId): string {
  const suit = suitsOf(g, at)[0] ?? 'clearing';
  return `${suit.charAt(0).toUpperCase()}${suit.slice(1)} ${at.replace(/^c/, '')}`;
}
