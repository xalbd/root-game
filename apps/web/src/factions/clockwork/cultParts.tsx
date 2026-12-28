import { type CardId, type ClockworkCultSummary, CONSPIRACIES, type SeatView } from '@root/engine';
import { cardArt } from '../../lib/art.ts';
import { count, suitName } from '../../lib/names.ts';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { PartText } from '../../ui/board/PartText.tsx';
import { ScrollList } from '../../ui/board/ScrollList.tsx';
import { reads } from '../../ui/CardZoom.tsx';
import { Facts } from '../../ui/Facts.tsx';
import { SuitIcon } from '../../ui/icons.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import { WoodenIcon } from '../../ui/Wooden.tsx';
import { GARDENS, SUITS } from '../cult/words.ts';
import { ServiceIcon } from '../riverfolk/ServiceIcon.tsx';
import type { PanelProps } from '../types.ts';
import { Tally } from './Strip.tsx';
import { CONSPIRACY } from './words.ts';

const summaryIn = (seat: SeatView) => seat.summary as unknown as ClockworkCultSummary;
/** The top one first. */
const soulsIn = (seat: SeatView): CardId[] => (seat.piles.lostSouls?.cards ?? []).toReversed();

/** Its order is no card of its own, but what most of the Lost Souls are. */
export function LizardOrder({ seat }: PanelProps) {
  const { suit, next } = summaryIn(seat);
  return (
    <div className="flex min-h-0 flex-col gap-1.5">
      <BoardPart aria-label="Order" className="board-box grid justify-items-center px-1.5 pb-1.5 text-xs">
        <Heading part="order" className="text-sm leading-5">
          Order
        </Heading>
        {suit ? (
          <>
            <SuitIcon suit={suit} className="size-10" />
            <strong>{suitName(suit)}</strong>
          </>
        ) : (
          <span className="text-center leading-3.5">Set when its turn begins</span>
        )}
        <span
          title="With the Lost Souls as they are now"
          className="mt-1 flex items-center gap-1 border-t border-current/30 pt-1"
        >
          Next: <SuitIcon suit={next} className="size-4.5" />
          <span className="sr-only">{suitName(next)}</span>
        </span>
      </BoardPart>
      <BoardPart aria-label="Acolytes" className="board-box flex-1 px-1.5 pb-1 text-center text-xs">
        <Heading part="acolytes" className="text-sm leading-5">
          Acolytes
        </Heading>
        <span className="flex items-center justify-center gap-1">
          <WoodenIcon faction={seat.faction} className="size-8" />
          <strong className="text-xl leading-6">{seat.boxed}</strong>
        </span>
      </BoardPart>
    </div>
  );
}

export function LizardState({ seat, onCard }: PanelProps) {
  const { space, gardens, rituals } = summaryIn(seat);
  const souls = soulsIn(seat);
  const now = CONSPIRACIES[space];
  return (
    <>
      <BoardPart aria-label="Conspiracies" className="board-box px-1.5 pb-1">
        <div className="flex items-baseline justify-between text-xs">
          <Heading part="conspiracies" className="text-sm leading-5">
            Conspiracies
          </Heading>
          <strong>{now && CONSPIRACY[now].name}</strong>
        </div>
        <ol className="grid grid-cols-5 gap-0.5">
          {CONSPIRACIES.map((name, i) => (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: the spaces of the track
              key={i}
              title={`${CONSPIRACY[name].name}. ${CONSPIRACY[name].text}`}
              aria-current={i === space ? 'true' : undefined}
              className={`grid h-6 place-items-center rounded-sm border-2 bg-[#fffdf8] [--color-ink:#23201a] ${i === space ? 'border-[#23201a]' : 'border-transparent opacity-60'}`}
            >
              {name === 'convert' && <WoodenIcon faction={seat.faction} className="size-4.5" />}
              {name === 'crusade' && <ServiceIcon service="mercenaries" />}
              {name === 'sanctify' && (
                <PieceIcon faction={seat.faction} kind="building" name={GARDENS.fox} className="size-4.5" />
              )}
              <span className="sr-only">{CONSPIRACY[name].name}</span>
            </li>
          ))}
        </ol>
        <ul aria-hidden="true" className="board-brief mt-0.5 leading-3">
          {Object.values(CONSPIRACY).map(({ name, text }) => (
            <li key={name}>
              <b>{name}:</b> {text}
            </li>
          ))}
        </ul>
      </BoardPart>
      <BoardPart aria-label="Gardens" className="board-box flex-1 px-2 pb-1">
        <Heading part="gardens" className="text-sm leading-5">
          Gardens
        </Heading>
        <ul className="flex justify-between text-xs">
          {SUITS.map((suit) => {
            const { built, points } = gardens[suit];
            return (
              <li key={suit} className="flex items-center gap-0.5">
                <PieceIcon faction={seat.faction} kind="building" name={GARDENS[suit]} className="size-5" />
                <strong className="text-sm leading-5">{built}</strong>
                <span className="sr-only"> built</span>
                <span
                  title={`Scores ${count(points, 'point')} in the Evening with this order`}
                  className="whitespace-nowrap"
                >
                  <LaurelIcon />+{points}
                </span>
              </li>
            );
          })}
        </ul>
        <PartText part="gardens" />
      </BoardPart>
      <BoardPart aria-label="Lost Souls" className="board-box flex min-h-0 flex-col px-1.5 pb-1">
        <Heading part="lostSouls" className="text-sm leading-5">
          Lost Souls <span className="font-sans text-xs font-bold">{souls.length}</span>
        </Heading>
        <ScrollList className="flex h-12 flex-wrap content-start gap-0.5">
          {souls.map((card, i) => (
            <li key={card}>
              <button
                type="button"
                {...reads(card)}
                title={i < rituals ? 'Revealed in its next Daylight, as it stands' : undefined}
                className={`block w-8 cursor-pointer overflow-hidden rounded-sm border-2 ${i < rituals ? 'border-[#23201a]' : 'border-transparent opacity-60'}`}
                onClick={() => onCard(card)}
              >
                <img
                  src={cardArt(card)}
                  alt={card.replace(/-\d+$/, '')}
                  className="aspect-[537/749] w-full"
                />
              </button>
            </li>
          ))}
        </ScrollList>
      </BoardPart>
    </>
  );
}

export function LizardStrip({ seat }: PanelProps) {
  const { gardens } = summaryIn(seat);
  return (
    <Facts>
      {SUITS.map((suit) => (
        <Tally
          key={suit}
          label={`${suitName(suit)} gardens: ${gardens[suit].built}, for ${count(gardens[suit].points, 'point')} with that order`}
          icon={<PieceIcon faction={seat.faction} kind="building" name={GARDENS[suit]} className="size-5" />}
        >
          {gardens[suit].built}
          <span className="ml-1 text-xs font-normal">
            <LaurelIcon /> {gardens[suit].points}
          </span>
        </Tally>
      ))}
      <Tally
        label={`${count(seat.boxed, 'acolyte')}, one conspiracy each`}
        icon={<WoodenIcon faction={seat.faction} className="size-4.5" />}
      >
        {seat.boxed}
      </Tally>
    </Facts>
  );
}

/** Beside the order of this turn. */
export function LizardNext({ seat }: PanelProps) {
  const { next } = summaryIn(seat);
  const text = `${count(soulsIn(seat).length, 'Lost Soul')}. The next order is ${suitName(next)} as it stands.`;
  return (
    <span title={text} className="flex items-center gap-1">
      <span aria-hidden="true" className="text-muted">
        Next
      </span>
      <SuitIcon suit={next} className="size-4.5" />
      <span className="sr-only">{text}</span>
    </span>
  );
}
