import type { AllianceSummary, Suit } from '@root/engine';
import { count, suitName } from '../../lib/names.ts';
import { Fact, Facts, SupplyFact } from '../../ui/Facts.tsx';
import { SupplyPiece } from '../../ui/PieceIcon.tsx';
import type { PanelProps } from '../types.ts';

export const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];

export function AllianceStrip({ seat, places, clearing }: PanelProps) {
  const { sympathy, capacity, operationsLeft } = seat.summary as AllianceSummary;
  const total = sympathy.placed + (seat.supply.sympathy ?? 0);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
      <ul aria-label="Bases" className="grid grid-cols-3 gap-1 text-xs">
        {SUITS.map((suit) => {
          const at = places.find((p) => p.name === `base-${suit}`)?.at;
          return (
            <li
              key={suit}
              className={`flex items-center gap-1.5 rounded border px-1 py-0.5 whitespace-nowrap ${at ? 'border-ink font-semibold' : 'border-dashed border-edge text-muted'}`}
            >
              <SupplyPiece
                seat={seat.seat}
                faction="alliance"
                kind="building"
                name={`base-${suit}`}
                className={`size-6 ${at ? '' : 'opacity-45'}`}
              />
              <span className="sr-only">{suitName(suit)} base: </span>
              {at ? clearing(at) : 'No base'}
            </li>
          );
        })}
      </ul>
      <div className="flex items-center gap-1.5 text-xs">
        <SupplyPiece seat={seat.seat} faction="alliance" kind="token" name="sympathy" />
        <span className="font-medium">Sympathy</span>
        <span className="sr-only">
          {sympathy.placed} of {total} placed
        </span>
        <Pips placed={sympathy.placed} total={total} />
        <span className="ml-auto whitespace-nowrap">
          {sympathy.cost === null ? (
            'All placed'
          ) : (
            <span title="The next one: supporters it costs, and points it scores">
              <span className="text-muted">Next </span>
              <strong className="font-semibold">{sympathy.cost}</strong>{' '}
              {sympathy.cost === 1 ? 'card' : 'cards'},{' '}
              <strong className="font-semibold">+{sympathy.points}</strong>
            </span>
          )}
        </span>
      </div>
      <Facts>
        {operationsLeft !== null && (
          <Fact label="Operations left" title="Military operations this Evening, one for each officer">
            <span className="rounded bg-ink px-1.5 text-panel">{operationsLeft}</span>
          </Fact>
        )}
        <Fact
          label="Supporters"
          title={
            capacity === null
              ? 'With a base there is no limit'
              : `At most ${count(capacity, 'supporter')} without a base`
          }
        >
          {seat.piles.supporters?.count ?? 0}
          {capacity !== null && <span className="font-normal"> of {capacity}</span>}
        </Fact>
        <Fact label="Officers" title="Each allows one military operation every Evening">
          {seat.boxed}
        </Fact>
        <SupplyFact
          seat={seat.seat}
          piece="warrior"
          label="Warriors left"
          title="Warriors neither on the map nor officers"
        >
          {seat.supply.warrior ?? 0}
        </SupplyFact>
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
