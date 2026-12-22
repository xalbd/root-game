import type { PlayerView } from '@root/engine';
import { factionLook } from '../lib/names.ts';
import { PlayerMark } from './PlayerMark.tsx';

interface Props {
  seat: PlayerView['seats'][number];
  name: string;
  target: number;
  connected: boolean;
  isYou: boolean;
  isTurn: boolean;
  isAwaited: boolean;
}

export function SeatCard({ seat, name, target, connected, isYou, isTurn, isAwaited }: Props) {
  return (
    <li
      className={`grid grid-cols-[minmax(0,1fr)] content-start gap-1.5 rounded-lg border-2 bg-panel p-2 lg:gap-2.5 lg:p-3 ${
        isAwaited ? 'border-ink' : 'border-line'
      }`}
    >
      <div className="flex items-center gap-2">
        <PlayerMark faction={seat.faction} className="size-8 lg:size-10" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate leading-tight font-semibold" title={name}>
            {name}
          </h3>
          <p className="flex items-center gap-1 text-xs text-muted">
            <span className={isYou ? '' : 'max-sm:sr-only'}>
              {isYou ? 'You' : factionLook(seat.faction).name}
              <span aria-hidden="true"> ·</span>
            </span>
            <span
              aria-hidden="true"
              className={`size-2 shrink-0 rounded-full border border-current ${connected ? 'bg-current' : ''}`}
            />
            {connected ? 'Here' : 'Away'}
          </p>
        </div>
        <p className="text-right leading-none whitespace-nowrap">
          <strong className="text-2xl tabular-nums lg:text-3xl">{seat.score}</strong>
          <span className="text-sm text-muted">
            <span className="sr-only"> points of </span>
            <span aria-hidden="true">/</span>
            {target}
          </span>
        </p>
      </div>
      <dl className="grid grid-cols-3 gap-1 text-center">
        <Stat label="Hand" title="Cards in hand" value={seat.handCount} />
        <Stat label="Supply" title="Warriors not on the map" value={seat.supply.warrior ?? 0} />
        <Stat label="Rules" title="Clearings ruled" value={seat.clearingsRuled} />
      </dl>
      <p className="min-h-5 text-xs font-semibold">
        {(isTurn || isAwaited) && (
          <span className={`rounded border border-ink px-1.5 py-px ${isAwaited ? 'bg-ink text-panel' : ''}`}>
            {[isTurn && (isYou ? 'Your turn' : 'Their turn'), isAwaited && 'Deciding now']
              .filter(Boolean)
              .join(' · ')}
          </span>
        )}
      </p>
    </li>
  );
}

function Stat({ label, title, value }: { label: string; title: string; value: number }) {
  return (
    <div title={title} className="flex flex-col-reverse rounded bg-paper py-0.5 lg:py-1">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-base leading-tight font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
