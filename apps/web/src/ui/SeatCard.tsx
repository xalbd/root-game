import type { CardId, PlayerView, SeatView, Suit } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import type { PanelProps } from '../factions/types.ts';
import { seatSpot } from '../lib/drop.ts';
import { goalOf } from '../lib/goal.ts';
import { itemName, type Names, suitName } from '../lib/names.ts';
import { CardChip } from './CardChip.tsx';
import { Fact, Facts } from './Facts.tsx';
import { HeldItems } from './HeldItems.tsx';
import { ItemIcon, SuitIcon } from './icons.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { useDrop } from './useDrag.ts';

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
    others: view.seats
      .filter((s) => s.seat !== seat.seat)
      .map((s) => ({ seat: s.seat, faction: s.faction, name: names.seat(s.seat) })),
  };
}

/** Everything about one player that is worth knowing at a glance. It is always open. */
export function SeatCard({ seat, view, names, connected, settingUp, onOpen, onCard }: Props) {
  const { name: factionName, Strip } = factionUi(seat.faction);
  const name = names.seat(seat.seat);
  const isTurn = !settingUp && view.turn.seat === seat.seat && view.winners.length === 0;
  const drop = useDrop(seatSpot(seat.seat));
  const isAwaited = view.waitingOn.some((w) => w.seat === seat.seat);
  return (
    <li
      {...drop}
      className={`grid grid-cols-[minmax(0,1fr)] content-start gap-1 rounded-lg border-2 bg-panel px-2 py-1 ${
        isAwaited ? 'border-ink' : 'border-line'
      }`}
    >
      <div className="flex items-center gap-2">
        <PlayerMark faction={seat.faction} className="size-9" />
        <div className="min-w-0 flex-1">
          <h3 className="leading-tight font-semibold">
            <button
              type="button"
              className="max-w-full cursor-pointer truncate underline decoration-edge underline-offset-3 hover:decoration-ink max-lg:min-h-8"
              title={`${name}: open everything`}
              onClick={onOpen}
            >
              {name}
              {seat.seat === view.you && ' (you)'}
              <span className="sr-only">, open everything</span>
            </button>
          </h3>
          {/* On one line, so that nothing below it moves when the turn passes, and four players fit. */}
          <p className="flex h-5 items-center gap-1 text-xs whitespace-nowrap">
            <span className="min-w-0 truncate text-muted" title={factionName}>
              {factionName}
            </span>
            {isTurn && (
              <span className="shrink-0 rounded border border-ink px-1 font-semibold" title="Has the turn">
                Turn
              </span>
            )}
            {isAwaited && (
              <span className="shrink-0 rounded bg-ink px-1 py-px font-semibold text-panel">Deciding</span>
            )}
            {!connected && (
              <span className="shrink-0 rounded border border-dashed border-ink px-1">Away</span>
            )}
          </p>
        </div>
        <Score seat={seat} view={view} names={names} />
      </div>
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
        <div className="border-t border-line pt-1 max-lg:hidden">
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

function Crafted({ seat: { faction, items: held, play }, onCard }: Pick<Props, 'seat' | 'onCard'>) {
  const { usesItems } = factionUi(faction);
  const items = usesItems ? [] : held;
  if (usesItems && held.length > 0) {
    return (
      <>
        {/* From this width on, the faction's own strip has them. */}
        <div className="lg:hidden">
          <HeldItems items={held} />
        </div>
        {play.length > 0 && <CraftedList items={[]} play={play} onCard={onCard} />}
      </>
    );
  }
  if (items.length + play.length === 0) return null;
  return <CraftedList {...{ items, play, onCard }} />;
}

function CraftedList({ items, play, onCard }: Pick<SeatView, 'items' | 'play'> & Pick<Props, 'onCard'>) {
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
