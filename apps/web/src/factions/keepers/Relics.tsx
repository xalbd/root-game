import { type KeepersSummary, RELICS, type Relic, type SeatView } from '@root/engine';
import { seatSpot } from '../../lib/drop.ts';
import { upper } from '../../lib/names.ts';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { Laurel } from '../../ui/board/Laurel.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import { useDrop } from '../../ui/useDrag.ts';
import { explains } from './explains.ts';
import { RELIC_NAMES } from './words.ts';

const SPACES = [0, 1, 2, 3];

/** A row for each type, filled from the left. A full column is a set. */
export function Relics({ seat }: { seat: SeatView }) {
  const { recovered } = seat.summary as KeepersSummary;
  const drop = useDrop(seatSpot(seat.seat));
  const isSet = (i: number) => RELICS.every((relic) => recovered[relic].length > i);
  return (
    <BoardPart {...drop} aria-label="Relics" className="board-box flex min-h-0 flex-col px-1.5 pb-1">
      <Heading part="relics" className="text-sm leading-5">
        Relics
      </Heading>
      <table className="min-h-0 w-full flex-1 [--grow:0.8] table-fixed border-separate border-spacing-0.5">
        <tbody>
          {RELICS.map((relic) => (
            <tr key={relic}>
              {SPACES.map((i) => (
                <Space key={i} {...{ seat, relic }} value={recovered[relic][i]} />
              ))}
            </tr>
          ))}
          <tr>
            {SPACES.map((i) => (
              <td
                key={i}
                className={`rounded text-center text-xs ${isSet(i) ? 'bg-[#ffe08a] text-[#23201a]' : ''}`}
                title={isSet(i) ? 'A full column, which scored 2 points' : 'A full column scores 2 points'}
              >
                <Laurel>+2</Laurel>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p aria-hidden="true" className="board-brief">
        <b>Recover:</b> {explains.recover?.brief}
      </p>
    </BoardPart>
  );
}

function Space({ seat, relic, value }: { seat: SeatView; relic: Relic; value: number | undefined }) {
  const { one, many } = RELIC_NAMES[relic];
  const label = value === undefined ? `Space for ${many}` : `${upper(one)} worth ${value}`;
  return (
    <td className="board-slot p-0" title={label}>
      <span className={`grid place-items-center ${value === undefined ? 'opacity-30 grayscale' : ''}`}>
        <PieceIcon
          faction={seat.faction}
          kind="token"
          name={value === undefined ? relic : `${relic}-${value}`}
          className="size-5.5"
        />
      </span>
      <span className="sr-only">{label}</span>
    </td>
  );
}
