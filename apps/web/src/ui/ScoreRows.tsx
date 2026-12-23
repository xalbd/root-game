import type { FactionId } from '@root/engine';
import type { ScoreRow } from '../factions/types.ts';
import { Laurel } from './board/Laurel.tsx';
import { PieceIcon } from './PieceIcon.tsx';

/** What a faction scores with, in wreaths as on its board. */
export const ScoreRows = ({ faction, rows }: { faction: FactionId; rows: ScoreRow[] }) => (
  <ul
    className="col-span-full grid content-end gap-1 border-t border-ink/20 pt-2 text-sm"
    aria-label="Points"
  >
    {rows.map(({ what, piece, points }) => (
      <li key={what} className="flex flex-wrap items-center gap-x-2">
        {piece && <PieceIcon faction={faction} {...piece} className="size-7" />}
        {what}
        <span className="sr-only">
          : {points.join(', ')} {points.length === 1 && points[0] === 1 ? 'point' : 'points'}
        </span>
        <span className="ml-auto flex" aria-hidden="true">
          {points.map(toWreath)}
        </span>
      </li>
    ))}
  </ul>
);

/** Neighbours may have the same points, so only their place tells them apart. */
const toWreath = (points: number, place: number) => <Laurel key={place}>{points}</Laurel>;
