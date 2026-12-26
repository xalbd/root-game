import { factionUi } from '../factions/index.ts';
import { closeDetails, openWithin } from '../lib/details.ts';
import { boardColor } from './boardColor.ts';
import { FactionBoard } from './FactionBoard.tsx';
import { LookingOnly } from './lookingOnly.ts';
import type { SeatProps } from './SeatCard.tsx';

/**
 * Another player's board, as if leaning over the table to read it. It lies on the lower part of the map, right above
 * your own, until it is closed. Whoever only watches has no board of their own, and sees it in that place.
 */
export function TheirBoard({
  isInFront = false,
  canClose = true,
  ...props
}: SeatProps & { isInFront?: boolean; canClose?: boolean }) {
  const { seat, names } = props;
  if (!factionUi(seat.faction).Board) return null;
  const name = names.seat(seat.seat);
  return (
    <LookingOnly value={true}>
      <section
        aria-label={`${name}'s board`}
        className={`@container faction-board flex w-[52rem] flex-col gap-1.5 rounded-lg p-2 pt-0.5 ${isInFront ? 'min-h-0 shrink-0 max-lg:h-61.5' : 'their-board z-20 h-61.5 self-end justify-self-center shadow-2xl ring-3 ring-panel [grid-area:map]'}`}
        style={boardColor(seat)}
      >
        <FactionBoard
          {...props}
          onCard={(card) => openWithin({ type: 'card', card })}
          who={<h2 className="max-w-28 shrink-0 truncate leading-tight font-semibold">{name}</h2>}
          end={
            canClose && (
              <button
                type="button"
                className="btn min-h-6 px-1.5 py-0 text-sm leading-none"
                title="Close"
                aria-label={`Close ${name}'s board`}
                onClick={closeDetails}
              >
                ✕
              </button>
            )
          }
        />
      </section>
    </LookingOnly>
  );
}
