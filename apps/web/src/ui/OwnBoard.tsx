import { factionUi } from '../factions/index.ts';
import { seatSpot } from '../lib/drop.ts';
import { panelProps, Score, SeatFacts, SeatName, type SeatProps, Standing } from './SeatCard.tsx';
import { useDrop } from './useDrag.ts';

/** Your faction board, in front of you as at a real table. It is what you play with. */
export function OwnBoard(props: SeatProps) {
  const { seat } = props;
  const drop = useDrop(seatSpot(seat.seat));
  const { name, color, ability, Board } = factionUi(seat.faction);
  return (
    <section
      {...drop}
      data-seat={seat.seat}
      aria-label="Your board"
      className={`faction-board flex min-h-0 min-w-0 flex-col gap-1.5 rounded-lg p-2 pt-0.5 shadow-lg ${Board ? 'w-[52rem]' : 'w-100'}`}
      style={{ backgroundColor: `var(--color-board-${color})` }}
    >
      <div className="flex h-7 items-center gap-2 text-white">
        <SeatName {...props} />
        {Board && (
          <span className="text-xs whitespace-nowrap" title="Clearings ruled">
            Rules <strong className="font-semibold">{seat.clearingsRuled}</strong>
          </span>
        )}
        <p className="min-w-0 flex-1 truncate text-center font-heading text-[1.1875rem] leading-none">
          {name}
        </p>
        {Board && ability && (
          <p className="truncate text-[0.6875rem]">
            <strong className="font-semibold">{ability.name}:</strong> {ability.text}
          </p>
        )}
        <Standing {...props} />
        <Score {...props} />
      </div>
      {Board ? (
        <div data-board="" className="contents">
          <Board {...panelProps(props)} />
        </div>
      ) : (
        <div className="parchment relative grid min-h-0 flex-1 content-start gap-1.5 overflow-y-auto rounded-sm px-2.5 py-2">
          <SeatFacts {...props} />
        </div>
      )}
    </section>
  );
}
