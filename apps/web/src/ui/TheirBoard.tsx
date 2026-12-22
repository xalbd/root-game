import { factionUi } from '../factions/index.ts';
import { closeDetails, openWithin } from '../lib/details.ts';
import { boardColor } from './boardColor.ts';
import { FactionBoard } from './FactionBoard.tsx';
import { LookingOnly } from './lookingOnly.ts';
import type { SeatProps } from './SeatCard.tsx';

/**
 * Another player's board, as if leaning over the table to read it. It lies on the lower part of the map, right above
 * your own, until it is closed.
 */
export function TheirBoard(props: SeatProps) {
  const { seat, names } = props;
  if (!factionUi(seat.faction).Board) return null;
  const name = names.seat(seat.seat);
  return (
    <LookingOnly value={true}>
      <section
        aria-label={`${name}'s board`}
        className="faction-board their-board z-20 flex h-61.5 w-[52rem] flex-col gap-1.5 self-end justify-self-center rounded-lg p-2 pt-0.5 shadow-2xl ring-3 ring-panel [grid-area:map]"
        style={boardColor(seat)}
      >
        <FactionBoard
          {...props}
          onCard={(card) => openWithin({ type: 'card', card })}
          who={<h2 className="max-w-28 shrink-0 truncate leading-tight font-semibold">{name}</h2>}
          end={
            <button
              type="button"
              className="btn min-h-6 px-2 py-0 text-xs"
              aria-label={`Close ${name}'s board`}
              onClick={closeDetails}
            >
              Close
            </button>
          }
        />
      </section>
    </LookingOnly>
  );
}
