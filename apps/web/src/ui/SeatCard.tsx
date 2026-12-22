import type { CardId, PlayerView, SeatView, Suit } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import type { PanelProps } from '../factions/types.ts';
import { goalOf } from '../lib/goal.ts';
import type { Names } from '../lib/names.ts';
import { suitName } from '../lib/names.ts';
import { CardChip } from './CardChip.tsx';
import { ItemIcon, itemName, SuitIcon } from './icons.tsx';
import { PlayerMark } from './PlayerMark.tsx';

interface Props {
  seat: SeatView;
  view: PlayerView;
  names: Names;
  connected: boolean;
  onOpen: () => void;
  onCard: (card: CardId) => void;
}

/** What a faction's panel needs to know, with everything on the map that belongs to this seat. */
export function panelProps({ seat, view, names, onCard }: Omit<Props, 'connected' | 'onOpen'>): PanelProps {
  return {
    seat,
    isTurn: view.turn.seat === seat.seat,
    onCard,
    clearing: names.clearing,
    places: view.clearings.flatMap((c) =>
      [...c.buildings, ...c.tokens].flatMap((p) => (p.seat === seat.seat ? [{ name: p.name, at: c.id }] : [])),
    ),
  };
}

/** Everything about one player that is worth knowing at a glance. It is always open. */
export function SeatCard({ seat, view, names, connected, onOpen, onCard }: Props) {
  const { name: factionName, Strip } = factionUi(seat.faction);
  const name = names.seat(seat.seat);
  const over = view.winners.length > 0;
  const isTurn = view.turn.seat === seat.seat && !over;
  const isAwaited = view.waitingOn.some((w) => w.seat === seat.seat);
  return (
    <li
      className={`grid grid-cols-[minmax(0,1fr)] content-start gap-1.5 rounded-lg border-2 bg-panel p-2 lg:px-2.5 ${
        isAwaited ? 'border-ink' : 'border-line'
      }`}
    >
      <div className="flex items-center gap-2">
        <PlayerMark faction={seat.faction} className="size-9 lg:size-10" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate leading-tight font-semibold" title={name}>
              {name}
            </h3>
            {seat.seat === view.you && <span className="text-xs text-muted">you</span>}
          </div>
          <p className="truncate text-xs text-muted">
            {factionName}
            {!connected && <strong className="font-semibold text-ink"> · Away</strong>}
          </p>
        </div>
        <Score seat={seat} view={view} names={names} />
      </div>
      <dl className="grid grid-cols-[1fr_1fr_1.6fr] gap-1 text-center">
        <Stat label="Hand" title="Cards in hand">
          {seat.handCount}
        </Stat>
        <Stat label="Rules" title="Clearings ruled">
          {seat.clearingsRuled}
        </Stat>
        <Stat label="Crafting" title="Crafting power left this turn, by suit">
          <Power crafting={seat.crafting} />
        </Stat>
      </dl>
      <Crafted seat={seat} onCard={onCard} />
      {Strip && (
        <div className="max-lg:hidden">
          <Strip {...panelProps({ seat, view, names, onCard })} />
        </div>
      )}
      <div className="flex min-h-6 items-center justify-between gap-2 text-xs">
        <span className="flex gap-1">
          {isTurn && <span className="rounded border border-ink px-1.5 py-px font-semibold">Their turn</span>}
          {isAwaited && <span className="rounded bg-ink px-1.5 py-0.5 font-semibold text-panel">Deciding</span>}
        </span>
        <button type="button" className="cursor-pointer underline underline-offset-2 max-lg:min-h-9" onClick={onOpen}>
          <span className="sr-only">{name}: </span>
          {Strip ? 'Whole board' : 'Details'}
        </button>
      </div>
    </li>
  );
}

function Score({ seat, view, names }: Pick<Props, 'seat' | 'view' | 'names'>) {
  const goal = goalOf(seat, view, names);
  if (goal) {
    return (
      <p className="text-right leading-tight" title={goal.text}>
        <strong className="block text-lg">{goal.progress || 'Allied'}</strong>
        <span className="text-xs text-muted">{goal.short}</span>
      </p>
    );
  }
  return (
    <p className="text-right leading-none whitespace-nowrap">
      <strong className="text-2xl tabular-nums lg:text-3xl">{seat.score}</strong>
      <span className="text-sm text-muted">
        <span className="sr-only"> points of </span>
        <span aria-hidden="true">/</span>
        {view.targetScore}
      </span>
    </p>
  );
}

function Stat({ label, title, children }: { label: string; title: string; children: React.ReactNode }) {
  return (
    <div title={title} className="flex flex-col-reverse justify-end rounded bg-paper py-0.5">
      <dt className="text-xs leading-tight text-muted">{label}</dt>
      <dd className="grid h-5.5 place-content-center text-base leading-tight font-semibold tabular-nums">
        {children}
      </dd>
    </div>
  );
}

const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];
function Power({ crafting }: { crafting: SeatView['crafting'] }) {
  const some = SUITS.filter((suit) => (crafting[suit] ?? 0) > 0);
  if (some.length === 0) return <>0</>;
  return (
    <span className="flex gap-1.5">
      {some.map((suit) => (
        <span key={suit} className="inline-flex items-center gap-0.5">
          <SuitIcon suit={suit} className="size-4.5" />
          <span className="sr-only">{suitName(suit)} </span>
          {crafting[suit]}
        </span>
      ))}
    </span>
  );
}

function Crafted({ seat: { items, play }, onCard }: Pick<Props, 'seat' | 'onCard'>) {
  if (items.length + play.length === 0) return <p className="text-xs text-muted">Nothing crafted yet</p>;
  return (
    <ul aria-label="Crafted" className="flex flex-wrap items-center gap-1">
      {items.map(({ id, item }) => (
        <li key={id} title={itemName(item)}>
          <ItemIcon item={item} className="size-5.5" />
          <span className="sr-only">{itemName(item)}</span>
        </li>
      ))}
      {play.map((card) => (
        <li key={card} className="max-w-full">
          <CardChip card={card} onOpen={onCard} />
        </li>
      ))}
    </ul>
  );
}
