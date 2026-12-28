import { type ClockworkRiverfolkSummary, MARKET, type SeatView, type Service } from '@root/engine';
import { count, suitName } from '../../lib/names.ts';
import { useRoom } from '../../lib/store.ts';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { PartText } from '../../ui/board/PartText.tsx';
import { Facts } from '../../ui/Facts.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import { PlayerMark } from '../../ui/PlayerMark.tsx';
import { Purse } from '../riverfolk/Purse.tsx';
import { CardsForSale, ServiceTag } from '../riverfolk/Shop.tsx';
import { POSTS, SERVICE_LABELS, SUITS } from '../riverfolk/words.ts';
import type { PanelProps } from '../types.ts';
import { Tally } from './Strip.tsx';

const summaryIn = (seat: SeatView) => seat.summary as unknown as ClockworkRiverfolkSummary;
export const marketOf = (seat: SeatView) => seat.piles[MARKET]?.cards ?? [];
/** A card is bought in the Market, so only these two have a button of their own here. */
const LASTING: Service[] = ['boats', 'mercenaries'];

/** What everybody would pay (Rootbotics 9.2.3). */
export function Prices({ seat, others }: PanelProps) {
  const { sells } = summaryIn(seat);
  return (
    <BoardPart aria-label="Services" className="board-box flex min-h-0 flex-col px-1.5 pb-1 text-xs">
      <Heading part="services" className="text-center text-sm leading-5">
        Services
      </Heading>
      <table className="w-full text-left leading-4">
        <thead className="text-[0.6875rem]">
          <tr>
            <th className="font-normal">For</th>
            <th className="text-right font-normal">Cost</th>
            <th className="text-right font-normal">Buys</th>
          </tr>
        </thead>
        <tbody>
          {others.map(({ seat: buyer, name, faction }) => (
            <tr key={buyer}>
              {/* No room for names, and those of bots begin alike. */}
              <th title={name}>
                <PlayerMark faction={faction} className="size-5" />
                <span className="sr-only">{name}</span>
              </th>
              <td className="w-7 text-right font-bold">{sells[buyer]?.cost}</td>
              <td className="w-8 text-right font-bold">{sells[buyer]?.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <PartText part="services" className="mt-1" />
    </BoardPart>
  );
}

const Hired = ({ seat, others, isShort }: Pick<PanelProps, 'seat' | 'others'> & { isShort?: boolean }) => {
  const { hired } = summaryIn(seat);
  const buyer = others.find((o) => o.seat === hired?.by);
  if (!hired || !buyer) return null;
  const what = hired.services.map((s) => SERVICE_LABELS[s]).join(' and ');
  const all = `${buyer.name} has ${what} this turn`;
  // On the board it has to stay on one line, however long the name is.
  return isShort ? (
    <p title={all} className="flex items-center gap-1 text-xs leading-4 whitespace-nowrap">
      <PlayerMark faction={buyer.faction} className="size-4" />
      <span aria-hidden="true">has {what}</span>
      <span className="sr-only">{all}</span>
    </p>
  ) : (
    <p className="text-xs leading-4">
      <strong className="font-semibold">{buyer.name}</strong> has {what} this turn
    </p>
  );
};

export function RobotState({ seat, others, onCard }: PanelProps) {
  const { posts, protects } = summaryIn(seat);
  return (
    <>
      <BoardPart aria-label="Market" className="board-box flex flex-1 flex-col px-1.5 pb-1 text-xs">
        <Heading part="market" className="text-sm leading-5">
          Market
        </Heading>
        <CardsForSale
          label="The Market, open to everyone"
          cards={marketOf(seat)}
          width="w-11"
          onCard={onCard}
        />
        <Hired seat={seat} others={others} isShort />
      </BoardPart>
      <BoardPart aria-label="Payments" className="board-box px-1.5 pb-0.5 text-xs">
        <Heading part="payments" className="text-sm leading-5">
          Payments
        </Heading>
        <div className="flex min-h-6 items-center gap-2">
          <Purse seat={seat} others={others} box="payments" />
          {(protects?.shield || protects?.sword) && <strong className="ml-auto">Protectionism</strong>}
        </div>
      </BoardPart>
      <BoardPart
        aria-label="Trade posts"
        className="board-box flex flex-wrap items-center justify-between gap-x-1 px-2 py-0.5 text-xs"
      >
        <Heading part="posts" className="text-sm leading-5">
          Posts
        </Heading>
        {SUITS.map((suit) => (
          <span
            key={suit}
            title={`${suitName(suit)} trade posts on the map`}
            className="flex items-center gap-1"
          >
            <PieceIcon faction={seat.faction} kind="token" name={POSTS[suit]} className="size-6" />
            <span className="sr-only">{suitName(suit)}: </span>
            <strong className="text-base leading-5">{posts[suit]}</strong>
          </span>
        ))}
        <PartText part="posts" className="w-full" />
      </BoardPart>
    </>
  );
}

/** What is for sale comes first, since that is what the others need to know. */
export function RobotStrip({ seat, others, onCard }: PanelProps) {
  const { sells, posts } = summaryIn(seat);
  const you = useRoom(({ room }) => room?.view?.you ?? null);
  const yours = you === null ? undefined : sells[you];
  const placed = SUITS.reduce((n, suit) => n + posts[suit], 0);
  return (
    <>
      <CardsForSale label="Their Market, open to everyone" cards={marketOf(seat)} onCard={onCard} />
      <ul aria-label="Services and what they cost" className="flex gap-1 text-xs">
        {LASTING.map((service) => (
          <li key={service} className="flex-auto">
            <ServiceTag service={service} cost={yours?.cost} />
          </li>
        ))}
      </ul>
      <Hired seat={seat} others={others} />
      {yours && (
        <p
          className="text-xs"
          title="At the start of your turn. One, and one more for each trade post where you have pieces."
        >
          You can buy <strong>{yours.count === 1 ? 'one' : `up to ${yours.count}`}</strong> a turn, for{' '}
          <strong>{yours.cost}</strong> warriors each
        </p>
      )}
      <Facts>
        <div title="Warriors that were paid to them" className="flex items-center gap-1">
          <dt className="text-muted">Paid</dt>
          <dd>
            <Purse seat={seat} others={others} box="payments" size="size-5" />
          </dd>
        </div>
        <Tally
          label={`${count(placed, 'trade post')} on the map`}
          icon={<PieceIcon faction={seat.faction} kind="token" name={POSTS.fox} className="size-5" />}
        >
          {placed}
        </Tally>
      </Facts>
    </>
  );
}
