import { CAPTAINS, type KnavesSummary } from '@root/engine';
import { join } from '../../lib/names.ts';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { reads } from '../../ui/CardZoom.tsx';
import { Fact, Facts } from '../../ui/Facts.tsx';
import { HeldItems } from '../../ui/HeldItems.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import { WoodenIcon } from '../../ui/Wooden.tsx';
import type { PanelProps } from '../types.ts';
import { captainCard } from './words.ts';

const ACCLAIM = 8;

export function KnavesStrip({ seat, others }: PanelProps) {
  const { captains, acting, prisoners, points } = seat.summary as KnavesSummary;
  const held = prisoners.reduce((n, p) => n + p.count, 0);
  const whose = join(
    prisoners.map((p) => `${p.count} of ${others.find((x) => x.seat === p.seat)?.name ?? 'you'}`),
  );
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1 lg:gap-0.75">
      <HeldItems items={seat.items} />
      <ul aria-label="Captains" className="flex gap-1 text-xs">
        {captains.map(({ captain, isSpent, at }) => (
          <li
            key={captain}
            {...reads(captainCard(captain))}
            className={`flex grow items-center gap-0.5 rounded border px-0.5 ${captain === acting ? 'shrink-0 border-ink bg-panel font-semibold' : 'min-w-0 border-line'} ${isSpent ? 'text-muted' : ''}`}
          >
            <WoodenIcon
              faction={seat.faction}
              name={captain}
              className={`size-5 ${isSpent || !at ? 'opacity-45' : ''}`}
            />
            <span className={`truncate ${isSpent ? 'line-through' : ''}`}>{CAPTAINS[captain].name}</span>
            <span className="sr-only">
              {captain === acting ? ' acts now' : isSpent ? ' has acted' : ' can act'}
              {!at && ', not on the map'}
            </span>
          </li>
        ))}
      </ul>
      <Facts>
        <Fact
          label="Prisoners"
          title={held === 0 ? 'Holds nobody prisoner' : `Holds ${whose} prisoner in the forests`}
          unit={held === 1 ? 'prisoner' : 'prisoners'}
        >
          {held}
        </Fact>
        <Fact
          label="Acclaim on the map"
          icon={<PieceIcon faction={seat.faction} kind="token" name="acclaim" />}
        >
          {ACCLAIM - (seat.supply.acclaim ?? 0)}
        </Fact>
        <Fact
          label="Next Evening"
          title="What the prisoners and the acclaim would score in the Evening"
          icon={<LaurelIcon />}
        >
          +{points.prisoners + points.acclaim}
        </Fact>
      </Facts>
    </div>
  );
}
