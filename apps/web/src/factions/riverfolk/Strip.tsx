import { type CardId, findCard, type RiverfolkSummary, SERVICES, type Service } from '@root/engine';
import { cardArt } from '../../lib/art.ts';
import { suitName } from '../../lib/names.ts';
import { gesture } from '../../lib/store.ts';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { useAsked } from '../../ui/board/useAsked.ts';
import { reads } from '../../ui/CardZoom.tsx';
import { Fact, Facts } from '../../ui/Facts.tsx';
import { SupplyPiece } from '../../ui/PieceIcon.tsx';
import type { PanelProps } from '../types.ts';
import { parts } from './explains.ts';
import { Purse, totalIn } from './Purse.tsx';
import { ServiceIcon } from './ServiceIcon.tsx';
import { dividends, POSTS, SERVICE_EFFECTS, SERVICE_LABELS, SUITS } from './words.ts';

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
      <OpenHand cards={seat.hand ?? []} onCard={onCard} />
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

/** There is no room for more on the small board. */
const SHORT: Record<Service, string> = { card: 'Card', boats: 'Boats', mercenaries: 'Mercenaries' };

/** For a buyer it is a button. Which card they buy, they choose among the cards below. */
function ServiceTag({ service, cost }: { service: Service; cost: number | null }) {
  const { decision } = useAsked();
  const options = decision?.options.filter((o) => o.action === `buy-${service}`) ?? [];
  const look =
    'flex w-full items-center justify-center gap-1 rounded border px-1 leading-5 whitespace-nowrap';
  const text = (
    <>
      <ServiceIcon service={service} />
      <span aria-hidden="true">{SHORT[service]}</span>
      <span className="sr-only">{SERVICE_LABELS[service]}</span>
      <strong className="text-sm">
        <span className="sr-only"> costs </span>
        {cost ?? '?'}
      </strong>
    </>
  );
  const title = `${SERVICE_LABELS[service]}: ${SERVICE_EFFECTS[service]}`;
  if (options.length === 0)
    return (
      <span title={title} className={`${look} border-line bg-panel`}>
        {text}
      </span>
    );
  return (
    <button
      type="button"
      title={title}
      className={`${look} board-piece-can border-transparent bg-panel`}
      onClick={() => gesture({ type: 'pick', picks: { action: `buy-${service}` } })}
    >
      <span className="sr-only">Buy </span>
      {text}
    </button>
  );
}

/** It always lies open (Law 11.2.3). */
function OpenHand({ cards, onCard }: { cards: CardId[]; onCard: PanelProps['onCard'] }) {
  const { decision } = useAsked();
  if (cards.length === 0) return <p className="text-xs text-muted">No cards for sale</p>;
  return (
    <ul aria-label="Their hand, open to everyone" className="flex min-w-0 gap-1 pr-0.5">
      {cards.map((card) => {
        const option = decision?.options.find((o) => o.id === `buy-card:${card}`);
        const info = findCard(card);
        return (
          <li key={card} className="min-w-0 flex-[0_1_2.25rem] last:shrink-0">
            <button
              type="button"
              {...reads(card)}
              className={`relative block w-9 cursor-pointer rounded-sm shadow-md ${option ? 'board-piece-can' : ''}`}
              onClick={() => (option ? gesture({ type: 'pick', picks: { id: option.id } }) : onCard(card))}
            >
              <img
                src={cardArt(card)}
                alt=""
                draggable={false}
                className="aspect-[537/749] w-full rounded-sm"
              />
              <span className="sr-only">
                {option && 'Buy '}
                {info?.name} ({info && suitName(info.suit)}){!option && ', read the card'}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
