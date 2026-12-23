import type { CardId, CardSuit, Column, EyrieSummary, Seat } from '@root/engine';
import type { ReactNode } from 'react';
import { cardArt } from '../../lib/art.ts';
import { thingOf } from '../../lib/choose.ts';
import { suitName } from '../../lib/names.ts';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { CardChip } from '../../ui/CardChip.tsx';
import { reads } from '../../ui/CardZoom.tsx';
import { Fact, Facts, SupplyFact } from '../../ui/Facts.tsx';
import { SuitIcon } from '../../ui/icons.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import { useDrop } from '../../ui/useDrag.ts';
import type { PanelProps } from '../types.ts';
import { STUCK, StuckMark } from './StuckMark.tsx';
import { COLUMNS, LEADERS } from './words.ts';

const columns = Object.keys(COLUMNS) as Column[];
/** Two rows of two. A longer column would push another player out of sight. */
const ROOM_FOR_ORDERS = 4;

export function EyrieStrip({ seat, onCard }: PanelProps) {
  const { decree, leader, points, current } = seat.summary as EyrieSummary;
  const roostsLeft = seat.supply.roost ?? 0;
  return (
    <div className="grid gap-1">
      <section aria-label="Decree" className="grid grid-cols-4 gap-1">
        {columns.map((column) => (
          <DecreeColumn
            key={column}
            seat={seat.seat}
            column={column}
            isCurrent={column === current}
            isDone={decree[column].length > 0 && decree[column].every((o) => o.done)}
          >
            <h4 className="text-center text-[0.6875rem] leading-tight font-semibold">{COLUMNS[column]}</h4>
            {decree[column].length > ROOM_FOR_ORDERS ? (
              <Tally orders={decree[column]} />
            ) : (
              <ul className="mt-0.5 flex min-h-5.5 flex-wrap justify-center gap-0.5">
                {decree[column].map((order, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a column only grows, or is emptied
                  <li key={i}>
                    <Order {...order} column={column} onCard={onCard} />
                  </li>
                ))}
              </ul>
            )}
          </DecreeColumn>
        ))}
      </section>
      <Facts>
        <div title={leader ? LEADERS[leader].ability : undefined} className="text-sm font-bold">
          <dt className="sr-only">Leader</dt>
          <dd>{leader ? LEADERS[leader].name : 'No leader yet'}</dd>
        </div>
        <SupplyFact
          seat={seat.seat}
          piece={{ kind: 'building', name: 'roost' }}
          label="Roosts"
          title={`Roosts on the map, with ${roostsLeft} left to build`}
          icon={<PieceIcon faction="eyrie" kind="building" name="roost" className="size-5" />}
        >
          {7 - roostsLeft}
          <span className="text-xs font-normal"> of 7</span>
        </SupplyFact>
        <Fact
          label="Every Evening"
          title="Points scored each Evening for roosts on the map"
          icon={<LaurelIcon />}
          unit="per turn"
        >
          +{points}
        </Fact>
      </Facts>
    </div>
  );
}

/** How many orders of each suit, for a long column. Each card is on the board, which opens with a click. */
function Tally({ orders }: { orders: EyrieSummary['decree'][Column] }) {
  return (
    <ul className="mt-0.5 flex flex-wrap justify-center gap-x-1 gap-y-0.5 text-xs font-semibold">
      {[...Map.groupBy(orders, (o) => o.suit)].map(([suit, same]) => {
        const done = same.filter((o) => o.done).length;
        const stuck = same.filter((o) => o.stuck).length;
        const label = `${same.length} ${suitName(suit)}${done > 0 ? `, ${done} done` : ''}${stuck > 0 ? `, ${stuck} ${STUCK}` : ''}`;
        return (
          <li key={suit} title={label} className="flex h-4.5 items-center gap-0.5">
            <SuitIcon suit={suit} className={`size-4.5 ${done === same.length ? 'opacity-50' : ''}`} />
            <span aria-hidden="true">{same.length}</span>
            {stuck > 0 && <StuckMark className="size-3.5" />}
            <span className="sr-only">{label}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Cards can be dropped on it. */
function DecreeColumn({
  seat,
  column,
  isCurrent,
  isDone,
  children,
}: {
  seat: Seat;
  column: Column;
  /** They are at it now. */
  isCurrent: boolean;
  isDone: boolean;
  children: ReactNode;
}) {
  const drop = useDrop(thingOf({ at: 'pile', seat, pile: column }));
  return (
    <div
      {...drop}
      className={`rounded border-2 p-0.5 lg:py-0 ${isCurrent ? 'border-ink' : 'border-transparent'} ${isDone && !isCurrent ? 'bg-panel/40 text-muted' : 'bg-panel'}`}
    >
      {isCurrent && <span className="sr-only">Now: </span>}
      {children}
    </div>
  );
}

function Order({
  card,
  suit,
  done,
  stuck,
  column,
  onCard,
}: {
  card: CardId | null;
  suit: CardSuit;
  done: boolean;
  stuck: boolean;
  column: Column;
  onCard: (card: CardId) => void;
}) {
  const label = `${COLUMNS[column]}: ${card ? suitName(suit) : 'Loyal Vizier, a bird'}${done ? ', done' : stuck ? `, ${STUCK}` : ''}`;
  const icon = (
    <span className="relative block">
      <SuitIcon suit={suit} className={`size-5.5 ${done ? 'opacity-50' : ''}`} />
      {done && (
        <svg viewBox="0 0 24 24" className="absolute -right-1 -bottom-1 size-4" aria-hidden="true">
          <circle
            cx={12}
            cy={12}
            r={11}
            fill="var(--color-ink)"
            stroke="var(--color-panel)"
            strokeWidth={2}
          />
          <path d="M6.5 12.5l4 4 7-8" fill="none" stroke="var(--color-panel)" strokeWidth={3.5} />
        </svg>
      )}
      {stuck && <StuckMark className="absolute -right-1 -bottom-1 size-3.5" />}
      <span className="sr-only">{label}</span>
    </span>
  );
  if (!card) return <span title={label}>{icon}</span>;
  return (
    <button
      type="button"
      {...reads(card)}
      className="block cursor-pointer rounded-full"
      onClick={() => onCard(card)}
    >
      {icon}
    </button>
  );
}

export function EyrieDetails({ seat, places, clearing, onCard }: PanelProps) {
  const { decree, leader, leadersLeft, points, draw, turmoilCost } = seat.summary as EyrieSummary;
  const roosts = places.filter((p) => p.name === 'roost').map((p) => clearing(p.at));
  return (
    <>
      <section className="grid gap-1.5">
        <h3 className="font-semibold">Decree</h3>
        <p className="text-muted">
          Every card is one order, in a clearing of its suit. Birds fit any suit. All of them must be carried
          out each turn, from left to right.
        </p>
        <dl className="grid gap-1.5">
          {columns.map((column) => (
            <div key={column} className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-2">
              <dt className="font-medium">{COLUMNS[column]}</dt>
              <dd className="flex flex-wrap gap-1">
                {decree[column].map(({ card, done }, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a column only grows, or is emptied
                  <span key={i} className="inline-flex max-w-full items-center gap-1">
                    {card ? (
                      <CardChip card={card} onOpen={onCard} />
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs">
                        <SuitIcon suit="bird" className="size-4.5" /> Loyal Vizier
                      </span>
                    )}
                    {done && <span className="text-xs text-muted">done</span>}
                  </span>
                ))}
                {decree[column].length === 0 && <span className="text-muted">Empty</span>}
              </dd>
            </div>
          ))}
        </dl>
        <p>
          If an order can't be carried out, turmoil follows: they lose {turmoilCost}{' '}
          {turmoilCost === 1 ? 'point' : 'points'}, the Decree is emptied, a new leader takes over and
          Daylight ends.
        </p>
      </section>
      <section className="grid gap-1">
        <h3 className="font-semibold">Leaders</h3>
        {leader && <img src={cardArt(leader)} alt="" className="mx-auto w-48 rounded-lg" />}
        <ul className="grid gap-1">
          {Object.entries(LEADERS).map(([id, { name, ability, viziers }]) => (
            <li key={id} className={id === leader ? 'rounded border border-ink px-2 py-1' : 'px-2'}>
              <strong className="font-semibold">{name}</strong>{' '}
              <span className="text-xs text-muted">
                {id === leader ? 'in charge' : leadersLeft.some((x) => x === id) ? 'available' : 'deposed'}
              </span>
              <br />
              {ability} Viziers in {viziers.map((v) => COLUMNS[v]).join(' and ')}.
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="font-semibold">Every Evening</h3>
        <p>
          Scores {points} and draws {draw} {draw === 1 ? 'card' : 'cards'}, then discards down to 5.
        </p>
      </section>
      <section>
        <h3 className="font-semibold">Roosts</h3>
        <p>{roosts.length > 0 ? `In ${roosts.join(', ')}.` : 'None on the map.'}</p>
      </section>
    </>
  );
}
