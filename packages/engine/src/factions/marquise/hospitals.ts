import type { FrameHandler, Game, Removal, Trigger } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { ASKED_ANYWAY, askForCard, spend, subjectCard } from '../../rules/cards.ts';
import { areBack, placePieces } from '../../rules/pieces.ts';
import { canPlace, handOf, matchesClearing, placeName, suitsOf } from '../../rules/queries.ts';
import { keepOf } from './board.ts';

type Wounded = { at: ClearingId; count: number };
type Hospitals = { seat: Seat; wounded: Wounded[]; removal?: number };

/**
 * Law 6.2.3, for any removal. One trigger for all clearings, since their order matters to nobody else. It comes with
 * the keep and any card in hand, both public, so that it doesn't tell whether a card fits.
 */
export function hospitalTriggers(g: Game, seat: Seat, { cause, pieces, id }: Removal): Trigger[] {
  if (keepOf(g, seat) === undefined) return [];
  // An effect they paid for may still draw them a card, as Tax Collector does.
  if (handOf(g, seat).length === 0 && cause !== 'cost') return [];
  const lost = pieces.filter((p) => p.seat === seat && p.kind === 'warrior');
  if (lost.length === 0) return [];
  const wounded = [...Map.groupBy(lost, (p) => p.at)]
    .map(([at, groups]): Wounded => ({ at, count: groups.reduce((n, p) => n + p.count, 0) }))
    .sort((a, b) => b.count - a.count);
  const data: Hospitals = { seat, wounded, removal: id };
  return [
    {
      because: seat,
      kind: 'marquise.hospitals',
      step: 'next',
      data,
      label: 'Field Hospitals (warriors may go back to the keep)',
    },
  ];
}

export const hospitals: FrameHandler = {
  enter(c, f) {
    const { seat, wounded, removal } = f.data as Hospitals;
    const [now, ...later] = wounded;
    const keep = keepOf(c, seat);
    if (removal !== undefined && areBack(c, seat, removal)) return c.pop(); // To Mousehold.
    if (!now || keep === undefined || !canPlace(c, seat, 'warrior', keep)) return c.pop();
    const suits = suitsOf(c, now.at).join(' or ');
    const rest = later.map((w) => `${w.count} from ${placeName(c, w.at)}`).join(', ');
    const asked = askForCard(c, {
      seat,
      kind: 'marquise.hospitals',
      lawRef: '6.2.3',
      prompt:
        `Return ${warriors(now.count)} from ${placeName(c, now.at)} to your keep for a ${suits} or bird card?` +
        (rest && ` You will be asked about these next: ${rest}.`),
      action: 'heal',
      verb: 'Spend',
      to: { zone: 'discard' },
      fits: (card) => matchesClearing(c, card, now.at),
      decline: "Don't use Field Hospitals",
      none: `You have no ${suits} or bird card for Field Hospitals. ${ASKED_ANYWAY}`,
    });
    if (!asked) c.pop();
  },
  answer(c, f, _d, o) {
    const data = f.data as Hospitals;
    const { seat } = data;
    const [now, ...later] = data.wounded;
    c.goto('next', { ...data, wounded: later } satisfies Hospitals);
    const keep = keepOf(c, seat);
    if (o.action === 'decline' || !now || keep === undefined) return;
    c.emit({ type: 'named', seat, name: 'Field Hospitals' });
    spend(c, seat, subjectCard(o), suitsOf(c, now.at));
    placePieces(c, seat, 'warrior', keep, now.count);
    if (data.removal !== undefined && later.length === 0)
      c.emit({ type: 'warriorsReturned', seat, removal: data.removal });
  },
};

const warriors = (n: number) => (n === 1 ? '1 warrior' : `${n} warriors`);
