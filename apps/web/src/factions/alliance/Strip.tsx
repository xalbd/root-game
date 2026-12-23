import type { AllianceSummary, Suit } from '@root/engine';
import { count, suitName } from '../../lib/names.ts';
import { Fact, Facts } from '../../ui/Facts.tsx';
import { CardIcon } from '../../ui/icons.tsx';
import { Next } from '../../ui/Next.tsx';
import { SupplyPiece } from '../../ui/PieceIcon.tsx';
import { WithPlaces } from '../../ui/WithPlaces.tsx';
import type { PanelProps } from '../types.ts';
import { parts } from './explains.ts';

export const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];

export function AllianceStrip({ seat, places, clearing }: PanelProps) {
  const { sympathy, capacity, operationsLeft } = seat.summary as AllianceSummary;
  const supporters = seat.piles.supporters?.count ?? 0;
  const total = sympathy.placed + (seat.supply.sympathy ?? 0);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
      <ul aria-label="Bases" title={parts.bases?.text} className="flex gap-1 text-xs">
        {SUITS.map((suit) => {
          const at = places.find((p) => p.name === `base-${suit}`)?.at;
          return (
            <li
              key={suit}
              className={`flex items-center gap-1.5 rounded border px-1 py-0.5 whitespace-nowrap ${at ? 'flex-1 border-ink bg-panel font-semibold' : 'min-w-10 justify-center border-dashed border-edge'}`}
            >
              <SupplyPiece
                seat={seat.seat}
                faction="alliance"
                kind="building"
                name={`base-${suit}`}
                className={`size-6 ${at ? '' : 'opacity-45'}`}
              />
              <span className="sr-only">{suitName(suit)} base: </span>
              {at ? <WithPlaces text={clearing(at)} /> : <span className="sr-only">not built</span>}
            </li>
          );
        })}
      </ul>
      <div className="flex items-center gap-1.5 text-xs">
        <SupplyPiece seat={seat.seat} faction="alliance" kind="token" name="sympathy" />
        <span
          className="font-medium"
          title="Whoever moves warriors into a clearing with sympathy, or removes it, has to give this player a card."
        >
          Sympathy
        </span>
        <span className="sr-only">
          {sympathy.placed} of {total} placed
        </span>
        <Pips placed={sympathy.placed} total={total} />
        <span className="ml-auto whitespace-nowrap">
          {sympathy.cost === null ? (
            'All placed'
          ) : (
            <Next points={sympathy.points} title="The next one: supporters it costs, and points it scores">
              <CardIcon />
              {sympathy.cost}
              <span className="sr-only"> {sympathy.cost === 1 ? 'card' : 'cards'}</span>
            </Next>
          )}
        </span>
      </div>
      <Facts>
        {operationsLeft !== null && (
          <Fact
            label="Operations left"
            title="Military operations left this Evening, one for each officer"
            unit={operationsLeft === 1 ? 'operation left' : 'operations left'}
          >
            <span className="rounded bg-ink px-1.5 text-panel">{operationsLeft}</span>
          </Fact>
        )}
        <Fact
          label="Supporters"
          title={
            capacity === null
              ? 'Supporters. With a base there is no limit'
              : `Supporters. At most ${count(capacity, 'supporter')} without a base`
          }
          unit={supporters === 1 && capacity === null ? 'supporter' : 'supporters'}
        >
          {supporters}
          {capacity !== null && <span className="text-xs font-normal"> of {capacity}</span>}
        </Fact>
        <Fact
          label="Officers"
          title="Officers. Each allows one military operation every Evening"
          unit={seat.boxed === 1 ? 'officer' : 'officers'}
        >
          {seat.boxed}
        </Fact>
      </Facts>
    </div>
  );
}

function Pips({ placed, total }: { placed: number; total: number }) {
  return (
    <span aria-hidden="true" className="flex gap-px">
      {Array.from({ length: total }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: places on a track
          key={i}
          className={`size-2 rounded-full border ${i < placed ? 'border-ink bg-player-green' : 'border-edge'}`}
        />
      ))}
    </span>
  );
}
