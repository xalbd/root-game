import type { CardId, PlayerView, SeatView, Suit } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import type { PanelProps } from '../factions/types.ts';
import { goalOf } from '../lib/goal.ts';
import { type Names, suitName } from '../lib/names.ts';
import { CardChip } from './CardChip.tsx';
import { Fact, Facts } from './Facts.tsx';
import { ItemIcon, itemName, SuitIcon } from './icons.tsx';
import { PlayerMark } from './PlayerMark.tsx';

interface Props {
  seat: SeatView;
  view: PlayerView;
  names: Names;
  connected: boolean;
  /** Nobody has the turn yet. */
  settingUp: boolean;
  onOpen: () => void;
  onCard: (card: CardId) => void;
}

/** What a faction's panel needs to know, with everything on the map that belongs to this seat. */
export function panelProps({
  seat,
  view,
  names,
  onCard,
}: Omit<Props, 'connected' | 'settingUp' | 'onOpen'>): PanelProps {
  return {
    seat,
    isTurn: view.turn.seat === seat.seat,
    onCard,
    clearing: names.shortClearing,
    places: view.clearings.flatMap((c) =>
      [...c.buildings, ...c.tokens].flatMap((p) =>
        p.seat === seat.seat ? [{ name: p.name, at: c.id }] : [],
      ),
    ),
  };
}

/** Everything about one player that is worth knowing at a glance. It is always open. */
export function SeatCard({ seat, view, names, connected, settingUp, onOpen, onCard }: Props) {
  const { name: factionName, Strip } = factionUi(seat.faction);
  const name = names.seat(seat.seat);
  const isTurn = !settingUp && view.turn.seat === seat.seat && view.winners.length === 0;
  const isAwaited = view.waitingOn.some((w) => w.seat === seat.seat);
  return (
    <li
      className={`grid grid-cols-[minmax(0,1fr)] content-start gap-1.5 rounded-lg border-2 bg-panel p-2 ${
        isAwaited ? 'border-ink' : 'border-line'
      }`}
    >
      <div className="flex items-center gap-2">
        <PlayerMark faction={seat.faction} className="size-9 lg:size-10" />
        <div className="min-w-0 flex-1">
          <h3 className="leading-tight font-semibold">
            <button
              type="button"
              className="max-w-full cursor-pointer truncate underline decoration-edge underline-offset-3 hover:decoration-ink max-lg:min-h-8"
              title={`${name}: open everything`}
              onClick={onOpen}
            >
              {name}
              <span className="sr-only">, open everything</span>
            </button>
          </h3>
          <p className="truncate text-xs text-muted">{factionName}</p>
        </div>
        <Score seat={seat} view={view} names={names} />
      </div>
      {/* Always there, so that nothing below it moves when the turn passes. */}
      <p className="flex min-h-5.5 flex-wrap gap-1 text-xs">
        {seat.seat === view.you && <span className="rounded border border-edge px-1.5 py-px">You</span>}
        {isTurn && <span className="rounded border border-ink px-1.5 py-px font-semibold">Has the turn</span>}
        {isAwaited && <span className="rounded bg-ink px-1.5 py-0.5 font-semibold text-panel">Deciding</span>}
        {!connected && <span className="rounded border border-dashed border-ink px-1.5 py-px">Away</span>}
      </p>
      <Facts>
        <Fact label="Hand" title="Cards in hand">
          {seat.handCount}
        </Fact>
        <Fact label="Rules" title="Clearings ruled">
          {seat.clearingsRuled}
        </Fact>
        <Fact label="Crafting" title="Crafting pieces that can still be used this turn, by suit">
          <Power crafting={seat.crafting} />
        </Fact>
      </Facts>
      <Crafted seat={seat} onCard={onCard} />
      {Strip && (
        <div className="border-t border-line pt-1.5 max-lg:hidden">
          <Strip {...panelProps({ seat, view, names, onCard })} />
        </div>
      )}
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

const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];
function Power({ crafting }: { crafting: SeatView['crafting'] }) {
  const some = SUITS.filter((suit) => (crafting[suit] ?? 0) > 0);
  if (some.length === 0) return <>none</>;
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
  if (items.length + play.length === 0) return null;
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
