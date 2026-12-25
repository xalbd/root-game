import { type RiverfolkSummary, SERVICES } from '@root/engine';
import { suitName } from '../../lib/names.ts';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { Fact, Facts } from '../../ui/Facts.tsx';
import { SupplyPiece } from '../../ui/PieceIcon.tsx';
import type { PanelProps } from '../types.ts';
import { parts } from './explains.ts';
import { Purse, totalIn } from './Purse.tsx';
import { CardsForSale, ServiceTag } from './Shop.tsx';
import { dividends, POSTS, SERVICE_LABELS, SUITS } from './words.ts';

/** What is for sale comes first, since that is what the others need to know. */
export function RiverfolkStrip({ seat, others, onCard }: PanelProps) {
  const { costs, hired, posts } = seat.summary as RiverfolkSummary;
  const buyer = others.find((o) => o.seat === hired?.by);
  const score = dividends(seat);
  const payments = totalIn(seat, 'payments');
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
      <ul aria-label="Services and what they cost" className="flex gap-1 text-xs">
        {SERVICES.map((service) => (
          <li key={service} className="flex-auto">
            <ServiceTag service={service} cost={costs[service]} />
          </li>
        ))}
      </ul>
      {buyer && hired && (
        <p className="truncate text-xs">
          <strong className="font-semibold">{buyer.name}</strong> has{' '}
          {hired.services.map((s) => SERVICE_LABELS[s]).join(' and ')} this turn
        </p>
      )}
      <CardsForSale label="Their hand, open to everyone" cards={seat.hand ?? []} onCard={onCard} />
      <div className="flex items-center gap-3 text-xs">
        <Facts>
          <div title={parts.funds?.text} className="flex items-center gap-1">
            <dt className="text-muted">Funds</dt>
            <dd>
              <Purse seat={seat} others={others} box="funds" size="size-5" />
            </dd>
          </div>
          {payments > 0 && (
            <Fact label="Paid" title={parts.payments?.text ?? ''}>
              {payments}
            </Fact>
          )}
          {score !== null && score > 0 && (
            <div
              title="Points for their funds in their next Birdsong, as it stands"
              className="inline-flex items-center font-semibold"
            >
              <dt>
                <LaurelIcon />
                <span className="sr-only">Funds score</span>
              </dt>
              <dd>+{score}</dd>
            </div>
          )}
        </Facts>
        <ul aria-label="Trade posts left" className="ml-auto flex gap-1.5">
          {SUITS.map((suit) => (
            <li
              key={suit}
              title={`${suitName(suit)} trade posts left to place`}
              className="flex items-center gap-0.5 font-bold"
            >
              <SupplyPiece seat={seat.seat} faction={seat.faction} kind="token" name={POSTS[suit]} />
              <span className="sr-only">{suitName(suit)}: </span>
              {3 - posts[suit].empty}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
