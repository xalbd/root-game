import { type CardId, findCard, type Service } from '@root/engine';
import { cardArt } from '../../lib/art.ts';
import { suitName } from '../../lib/names.ts';
import { gesture } from '../../lib/store.ts';
import { useAsked } from '../../ui/board/useAsked.ts';
import { reads } from '../../ui/CardZoom.tsx';
import type { PanelProps } from '../types.ts';
import { ServiceIcon } from './ServiceIcon.tsx';
import { SERVICE_EFFECTS, SERVICE_LABELS } from './words.ts';

/** There is no room for more on the small board. */
const SHORT: Record<Service, string> = { card: 'Card', boats: 'Boats', mercenaries: 'Mercenaries' };

/** For a buyer it is a button. Which card they buy, they choose among the cards below. */
export function ServiceTag({ service, cost }: { service: Service; cost?: number | null | undefined }) {
  const { decision } = useAsked();
  const options = decision?.options.filter((o) => o.action === `buy-${service}`) ?? [];
  const look =
    'flex w-full items-center justify-center gap-1 rounded border px-1 leading-5 whitespace-nowrap';
  const text = (
    <>
      <ServiceIcon service={service} />
      <span aria-hidden="true">{SHORT[service]}</span>
      <span className="sr-only">{SERVICE_LABELS[service]}</span>
      {cost !== undefined && (
        <strong className="text-sm">
          <span className="sr-only"> costs </span>
          {cost ?? '?'}
        </strong>
      )}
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

interface ForSale {
  label: string;
  cards: CardId[];
  width?: string;
  onCard: PanelProps['onCard'];
}
/** These always lie open (Law 11.2.3, Rootbotics 9.2.1). */
export function CardsForSale({ label, cards, width = 'w-9', onCard }: ForSale) {
  const { decision } = useAsked();
  if (cards.length === 0) return <p className="text-xs text-muted">No cards for sale</p>;
  return (
    <ul aria-label={label} className="flex min-w-0 gap-1 pr-0.5">
      {cards.map((card) => {
        const option = decision?.options.find((o) => o.id === `buy-card:${card}`);
        const info = findCard(card);
        return (
          <li key={card} className="min-w-0 flex-[0_1_auto] last:shrink-0">
            <button
              type="button"
              {...reads(card)}
              className={`relative block ${width} cursor-pointer rounded-sm shadow-md ${option ? 'board-piece-can' : ''}`}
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
