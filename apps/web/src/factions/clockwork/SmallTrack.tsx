import type { FactionId } from '@root/engine';
import { PieceIcon } from '../../ui/PieceIcon.tsx';

interface Props {
  faction: FactionId;
  kind: 'building' | 'token';
  name: string;
  placed: number;
  /** Below each space, from left to right. */
  points: readonly number[];
  /** Whether the last space that is uncovered is what scores, or else each token does as it leaves. */
  isStanding?: boolean;
}

/** A track as printed, for boards with little room: the points stand below their spaces. */
export const SmallTrack = ({ faction, kind, name, placed, points, isStanding = false }: Props) => (
  <ol aria-hidden="true" className="flex justify-between">
    {points.map((n, i) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: the spaces of the board
      <li key={i} className="grid justify-items-center">
        <PieceIcon
          {...{ faction, kind, name }}
          className={`${points.length > 7 ? 'size-4' : 'size-5'} ${i < placed ? 'opacity-25' : ''}`}
        />
        <span
          className={`rounded-sm ${points.length > 7 ? 'tracking-tighter' : 'px-0.5'} text-[0.6875rem] leading-3 font-semibold ${i === placed - (isStanding ? 1 : 0) ? 'bg-ink text-panel' : ''}`}
        >
          +{n}
        </span>
      </li>
    ))}
  </ol>
);
