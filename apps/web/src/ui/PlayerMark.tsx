import type { FactionId } from '@root/engine';
import { factionUi } from '../factions/index.ts';

/** Around 0,0. */
export function FigureShape({
  faction,
  onTile = false,
}: {
  faction: FactionId;
  /** Printed on cardboard of the same colour, where its own could hardly be seen. */
  onTile?: boolean;
}) {
  const { figure, color } = factionUi(faction);
  const { path, fill, outline } = figure;
  if (onTile) return <path d={path} fill={`var(--color-on-tile-${color})`} />;
  return (
    <path
      d={path}
      fill={fill ?? `var(--color-player-${color})`}
      stroke={outline ?? (fill ? '#000' : 'white')}
      strokeWidth={outline ? 0.09 : fill ? 0.04 : 0.12}
      strokeLinejoin="round"
    />
  );
}

/** Stands for a player wherever their name is. */
export function PlayerMark({ faction, className = 'size-8' }: { faction: FactionId; className?: string }) {
  return (
    <svg viewBox="-1.25 -1.25 2.5 2.5" className={`shrink-0 ${className}`} aria-hidden="true">
      <FigureShape faction={faction} />
    </svg>
  );
}
