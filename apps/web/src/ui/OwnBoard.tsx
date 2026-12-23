import { factionUi } from '../factions/index.ts';
import { seatSpot } from '../lib/drop.ts';
import { boardColor } from './boardColor.ts';
import { FactionBoard } from './FactionBoard.tsx';
import { SeatFacts, SeatName, type SeatProps } from './SeatCard.tsx';
import { useDrop } from './useDrag.ts';

/** Your faction board, in front of you as at a real table. It is what you play with. */
export function OwnBoard(props: SeatProps) {
  const { seat } = props;
  const drop = useDrop(seatSpot(seat.seat));
  const { Board } = factionUi(seat.faction);
  return (
    <section
      {...drop}
      data-seat={seat.seat}
      aria-label="Your board"
      data-own-board=""
      className={`faction-board flex min-h-0 min-w-0 flex-col gap-1.5 rounded-lg p-2 pt-0.5 shadow-lg ${Board ? 'w-[52rem]' : 'w-100'}`}
      style={boardColor(seat)}
    >
      <FactionBoard
        {...props}
        who={<SeatName {...props} isLong />}
        instead={
          <div className="parchment relative grid min-h-0 flex-1 content-start gap-1.5 overflow-y-auto rounded-sm px-2.5 py-2">
            <SeatFacts {...props} />
          </div>
        }
      />
    </section>
  );
}
