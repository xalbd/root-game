import {
  type CardId,
  type ClearingSuit,
  findCard,
  type HeldItem,
  type Option,
  type PlayerView,
  type SeatView,
} from '@root/engine';
import { useState } from 'react';
import { factionUi } from '../factions/index.ts';
import type { PanelProps, ScoreRow } from '../factions/types.ts';
import { usedCard } from '../lib/choiceText.ts';
import { cardThing, type Picks, stageOf, thingOf } from '../lib/choose.ts';
import { seatSpot } from '../lib/drop.ts';
import { alliesOf, goalOf, isScoring } from '../lib/goal.ts';
import { count, itemName, type Names, signed, suitName } from '../lib/names.ts';
import { nearWin, wayToWin } from '../lib/nearWin.ts';
import { countOn } from '../lib/onCards.ts';
import { pointsAt } from '../lib/pointedAt.ts';
import { gesture, useRoom } from '../lib/store.ts';
import { LaurelIcon } from './board/Laurel.tsx';
import { revealedBy } from './board/Revealed.tsx';
import { useAsked } from './board/useAsked.ts';
import { boardColor } from './boardColor.ts';
import { CardChip } from './CardChip.tsx';
import { reads } from './CardZoom.tsx';
import { Fact, Facts, SupplyFact } from './Facts.tsx';
import { CardIcon, CrownIcon, ItemIcon, SuitIcon } from './icons.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { useDrop } from './useDrag.ts';

export interface SeatProps {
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
  settingUp = false,
}: Pick<SeatProps, 'seat' | 'view' | 'names' | 'onCard'> & { settingUp?: boolean }): PanelProps {
  const isPlaying = view.turn.seat === seat.seat && !settingUp && view.winners.length === 0;
  const afterDrawing = ['hand.discard', ...(factionUi(seat.faction).afterDrawing ?? [])];
  return {
    seat,
    own: seat.seat === view.you ? view.own : null,
    isTurn: view.turn.seat === seat.seat,
    phase: isPlaying ? view.turn.phase : null,
    willDraw: isPlaying && !view.waitingOn.some((w) => w.seat === seat.seat && afterDrawing.includes(w.kind)),
    onCard,
    clearing: names.shortClearing,
    places: view.clearings.flatMap((c) =>
      [...c.buildings, ...c.tokens].flatMap((p) =>
        p.seat === seat.seat ? [{ name: p.name, at: c.id }] : [],
      ),
    ),
    draft: view.draft,
    others: view.seats
      .filter((s) => s.seat !== seat.seat)
      .map((s) => ({ seat: s.seat, faction: s.faction, name: names.seat(s.seat) })),
  };
}

/** A longer name, such as "Riverfolk Company", is set a little narrower so that it is whole. */
const LONG_FACTION = 16;

/** A click on something with a use of its own, such as a crafted card, is not meant for the board under it. */
const isOwnUse = (target: EventTarget) => target instanceof Element && target.closest('button, a') !== null;

/**
 * Everything about one player that is worth knowing at a glance. A click expands it to what their abilities and cards
 * do.
 */
export function SeatCard({
  isExpanded,
  onExpand,
  picks,
  ...props
}: SeatProps & {
  isExpanded: boolean;
  /** Not while a click on the boards is an answer. */
  onExpand?: () => void;
  /** What picks this player, if the question now is which one. */
  picks?: Picks;
}) {
  const { seat, view, names, onOpen } = props;
  const drop = useDrop(seatSpot(seat.seat));
  const isTurn = hasTurn(props);
  const { name: faction, nameWithVariant = faction, variant, scores } = factionUi(seat.faction);
  const which = variant?.(seat.summary);
  const name = which ? `${nameWithVariant}, ${which}` : faction;
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: there is a button in it for the keyboard
    <li
      {...drop}
      data-seat={seat.seat}
      data-expanded={isExpanded || undefined}
      data-expandable={onExpand ? '' : undefined}
      onClick={(e) => {
        if (!isOwnUse(e.target)) onExpand?.();
      }}
      className={`faction-board seat-card relative isolate grid grid-cols-[minmax(0,1fr)] content-start rounded-lg border-2 px-0.5 pb-0.5 ${isTurn ? 'seat-playing z-10' : 'border-[#0005]'}`}
      style={boardColor(seat)}
    >
      {/* Over everything but the crafted cards and items, which can still be read. */}
      {picks && (
        <button
          type="button"
          aria-label={`Choose ${names.seat(seat.seat)}`}
          className="seat-choice board-piece-can absolute -inset-0.5 z-10 rounded-lg"
          onClick={() => gesture({ type: 'pick', picks })}
        />
      )}
      {/* On one line, so that nothing below it moves when the turn passes, and four players fit. */}
      <div
        // Over the frame of a choice, but a click there still chooses.
        className={`relative flex h-8 items-center gap-1.5 px-1 text-(--on-board) lg:h-7 lg:gap-1 ${picks ? 'pointer-events-none z-20' : ''}`}
      >
        <span className={`rounded-full bg-parchment ${isTurn ? 'p-px' : 'p-0.5'}`}>
          <PlayerMark faction={seat.faction} className={isTurn ? 'size-6.5' : 'size-5.5 lg:size-5'} />
        </span>
        <SeatName
          seat={seat}
          view={view}
          names={names}
          onOpen={onExpand ?? onOpen}
          isExpanded={onExpand && isExpanded}
        />
        <span
          className={`min-w-0 flex-1 ${name.length > LONG_FACTION ? 'line-clamp-2 text-[0.6875rem] leading-3 tracking-tight' : 'line-clamp-2 text-xs leading-3'}`}
          title={name}
        >
          {name}
        </span>
        <Standing {...props} />
        {onExpand && <ExpandMark />}
        <Score seat={seat} view={view} names={names} />
      </div>
      <div className="seat-parchment overflow-clip rounded-md bg-parchment">
        <div className="seat-body fades grid grid-cols-[minmax(0,1fr)] gap-1 px-1.5 pb-1 lg:gap-0.75 lg:pb-0.5">
          <SeatFacts {...props} />
          <Abilities {...props} isExpanded={isExpanded} />
          <CardTexts seat={seat} onCard={props.onCard} />
          {isExpanded && scores && <ScoreLines rows={scores} />}
        </div>
        {isExpanded && (
          // Not in what scrolls, so that it is always in sight.
          <div className="shrink-0 px-1.5 pt-0.5 pb-1.5">
            <button type="button" className="btn min-h-7 w-full py-0.5 text-xs" onClick={onOpen}>
              Show the whole board
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

/** There is more to read. It points up once that is open. */
const ExpandMark = () => (
  <svg viewBox="0 0 12 12" className="expand-mark size-3 shrink-0" aria-hidden="true">
    <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
  </svg>
);

const MORE = '-mx-1.5 mt-0.5 border-t border-line px-1.75 pt-1 text-xs leading-snug';

/** What only this faction can do, where there is room to say it. */
function Abilities({
  seat,
  settingUp,
  isExpanded,
}: Pick<SeatProps, 'seat' | 'settingUp'> & { isExpanded: boolean }) {
  const { abilities, more } = factionUi(seat.faction);
  const lines = [
    ...(abilities?.(seat.summary, settingUp) ?? []).filter((x) => !x.isOnStrip),
    ...(isExpanded ? (more?.(seat.summary) ?? []) : []),
  ];
  if (lines.length === 0) return null;
  return (
    <ul className={`if-roomy ${MORE}`}>
      {lines.map(({ name, text }) => (
        <li key={name}>
          <strong className="font-semibold">{name}:</strong> {text}
        </li>
      ))}
    </ul>
  );
}

const ScoreLines = ({ rows }: { rows: ScoreRow[] }) => (
  <ul aria-label="Points" className={`grid ${MORE}`}>
    {rows.map(({ what, points }) => (
      <li key={what}>
        {what}: <LaurelIcon /> <strong className="font-semibold">{points.join(', ')}</strong>
      </li>
    ))}
  </ul>
);

/** What each crafted card does, in place of the list of their names. */
function CardTexts({ seat: { play }, onCard }: Pick<SeatProps, 'seat' | 'onCard'>) {
  if (play.length === 0) return null;
  return (
    <ul aria-label="Crafted cards" className={`card-texts ${MORE}`}>
      {play.map((id) => {
        const card = findCard(id);
        return (
          card && (
            <li key={id}>
              <button
                type="button"
                {...reads(id)}
                className="w-full cursor-pointer rounded-sm text-left hover:bg-track"
                onClick={() => onCard(id)}
              >
                <SuitIcon suit={card.suit} className="mr-1 inline size-4 align-[-0.2em]" />
                <strong className="font-semibold">{card.name}:</strong> {card.text}
              </button>
            </li>
          )
        );
      })}
    </ul>
  );
}

export function SeatName({
  seat,
  view,
  names,
  onOpen,
  isLong = false,
  isExpanded,
}: Pick<SeatProps, 'seat' | 'view' | 'names' | 'onOpen'> & {
  /** There may be room for twenty letters. If not, it gives way before what the board says, down to a few letters. */
  isLong?: boolean;
  /** For a board that this expands. */
  isExpanded?: boolean;
}) {
  const name = names.seat(seat.seat);
  const does = isExpanded === undefined ? 'open everything' : 'read more';
  const givesWay = isLong && name.length > 7;
  return (
    <h3 className={`leading-tight font-semibold ${givesWay ? 'min-w-14 shrink-[99]' : 'min-w-0 shrink-0'}`}>
      <button
        type="button"
        className={`${isLong ? 'max-w-full align-bottom' : 'max-w-28 min-h-6 min-w-6'} cursor-pointer truncate underline decoration-current/50 underline-offset-3 hover:decoration-current max-lg:min-h-8 max-lg:max-w-44 relative z-20`}
        aria-expanded={isExpanded}
        title={`${name}: ${does}`}
        onClick={onOpen}
      >
        {name}
        {seat.seat === view.you && <span className="lg:sr-only"> (you)</span>}
        <span className="sr-only">, {does}</span>
      </button>
    </h3>
  );
}

const hasTurn = ({ seat, view, settingUp }: Pick<SeatProps, 'seat' | 'view' | 'settingUp'>) =>
  !settingUp && view.turn.seat === seat.seat && view.winners.length === 0;

/** Whether they have to decide although it isn't their turn, or are away. */
export function Standing(props: SeatProps) {
  const { seat, view, connected } = props;
  const isTurn = hasTurn(props);
  const isAwaited = view.waitingOn.some((w) => w.seat === seat.seat);
  return (
    <span className="flex shrink-0 gap-0.75 text-[0.6875rem] leading-4 tracking-tight whitespace-nowrap">
      {isTurn && <span className="sr-only">Has the turn</span>}
      {isAwaited && !isTurn && (
        <span className="rounded bg-ink px-1 py-px font-semibold text-panel">Deciding</span>
      )}
      {!connected && <span className="rounded border border-dashed border-current px-1">Away</span>}
    </span>
  );
}

/** What every faction has, what they crafted, and what only this faction has. */
export function SeatFacts({
  seat,
  view,
  names,
  onCard,
}: Pick<SeatProps, 'seat' | 'view' | 'names' | 'onCard'>) {
  const { Strip, isBot } = factionUi(seat.faction);
  const way = wayToWin(seat, view, names);
  const shown = revealedBy(seat).length;
  return (
    <>
      {way && (
        <p
          data-way={seat.victory.type}
          data-near={way.isNear || undefined}
          className={`-mx-1.5 -mb-1 truncate px-1.75 py-px text-xs font-semibold lg:-mb-0.75 ${way.isNear ? 'bg-near-win text-[#1c1c1c]' : 'border-b border-line'}`}
        >
          {way.text}
        </p>
      )}
      {/* The same for everybody, so that players can be compared. */}
      <div
        data-facts=""
        // Four suits only just fit on the line, and so do three beside what else is said about the hand.
        data-tight={
          // "No crafting" is as wide as two.
          Math.max(2, SUITS.filter((suit) => (seat.crafting[suit] ?? 0) > 0).length) +
            (seat.frogsInHand ? 1 : 0) +
            (shown > 0 ? 1 : 0) >=
            4 || undefined
        }
        className="-mx-1.5 flex items-center gap-3 bg-track px-1.75 py-0.5"
      >
        <Facts>
          {!isBot && (
            <Fact label="Hand" title="Cards in hand" icon={<CardIcon />}>
              {seat.handCount}
              {seat.frogsInHand !== undefined && seat.frogsInHand > 0 && (
                <span
                  className="ml-1 inline-flex items-center gap-0.5 align-[0.05em] text-xs leading-4 font-semibold"
                  title={`${count(seat.frogsInHand, 'frog card')} among them. Their back is different, so everybody can tell.`}
                >
                  <SuitIcon suit="frog" className="size-4" />
                  {seat.frogsInHand}
                  <span className="sr-only"> of them frog cards</span>
                </span>
              )}
              {shown > 0 && (
                <span className="ml-1 text-xs font-semibold" title="Revealed this turn">
                  +{shown}
                  <span className="sr-only"> revealed</span>
                </span>
              )}
            </Fact>
          )}
          <Fact label="Rules" title="Clearings ruled" icon={<CrownIcon />}>
            {seat.clearingsRuled}
          </Fact>
          {seat.supply.warrior !== undefined && (
            <SupplyFact
              seat={seat.seat}
              piece="warrior"
              label="Warriors left"
              title="Warriors left in the supply"
              icon={<PlayerMark faction={seat.faction} className="size-4.5" />}
              unit="left"
            >
              {seat.supply.warrior}
            </SupplyFact>
          )}
        </Facts>
        {isBot ? (
          <span
            className="ml-auto text-xs text-muted"
            title="Hates surprises: ambush cards can't be played against a bot (Rootbotics 2.8.2)"
          >
            No hand, no ambushes
          </span>
        ) : (
          <span className="ml-auto text-xs" title="Crafting pieces that can still be used this turn, by suit">
            {SUITS.some((suit) => (seat.crafting[suit] ?? 0) > 0) ? (
              <>
                <span className="sr-only">Crafting </span>
                <Power crafting={seat.crafting} />
              </>
            ) : (
              <span className="text-muted">No crafting</span>
            )}
          </span>
        )}
      </div>
      <Crafted seat={seat} onCard={onCard} />
      {Strip && <Strip {...panelProps({ seat, view, names, onCard })} />}
    </>
  );
}

/** The look of a prize, on whoever may win soon. */
const NEAR_WIN = 'rounded-md bg-near-win px-1 text-[#1c1c1c] shadow-[0_0_0_1.5px_#1c1c1c]';

export function Score({ seat, view, names }: Pick<SeatProps, 'seat' | 'view' | 'names'>) {
  const goal = isScoring(seat) ? null : goalOf(seat, view, names);
  const near = nearWin(seat, view, names);
  if (goal) {
    return (
      <p
        data-score=""
        {...pointsAt(goal.ruled)}
        className={`flex max-w-32 shrink-0 items-baseline gap-1 text-right leading-none whitespace-nowrap ${near ? NEAR_WIN : ''}`}
        title={near ?? goal.text}
      >
        {!goal.progress && <strong className="truncate text-sm font-semibold">{goal.short}</strong>}
        {goal.progress && <span className="text-xs font-semibold">{goal.short}</span>}
        {goal.progress && (
          <span>
            <strong className="text-2xl/6 tabular-nums">{goal.progress.split(' of ')[0]}</strong>
            <span className="text-sm opacity-80">
              <span className="sr-only"> of </span>
              <span aria-hidden="true">/</span>
              {goal.progress.split(' of ')[1]}
            </span>
          </span>
        )}
      </p>
    );
  }
  return (
    <p
      data-score=""
      className={`flex shrink-0 items-baseline text-right leading-none whitespace-nowrap ${near ? NEAR_WIN : ''}`}
      title={near ?? undefined}
    >
      {alliesOf(seat, view).map((ally) => {
        const words = `${names.seat(ally.seat)} wins too if ${names.seat(seat.seat)} wins`;
        return (
          <span key={ally.seat} title={words} className="mr-1 flex items-center self-center text-xs">
            <span aria-hidden="true">+</span>
            <PlayerMark faction={ally.faction} className="size-5" />
            <span className="sr-only">{words}. </span>
          </span>
        );
      })}
      <strong className="relative text-2xl/6 tabular-nums">
        {/* The same place may show another player next, whose score is no change of this one. */}
        <Gain key={seat.seat} score={seat.score} />
        {seat.score}
      </strong>
      <span className="text-sm opacity-80">
        <span className="sr-only"> points of </span>
        <span aria-hidden="true">/</span>
        {view.targetScore}
      </span>
    </p>
  );
}

/** By how much a score just changed, for a moment over the target, which everybody knows. Looking back isn't something that happened. */
function Gain({ score }: { score: number }) {
  const isPast = useRoom((s) => s.past !== null);
  const [last, setLast] = useState({ score, isPast, by: 0, nth: 0 });
  if (last.score !== score || last.isPast !== isPast)
    setLast({ score, isPast, by: isPast || last.isPast ? 0 : score - last.score, nth: last.nth + 1 });
  return last.by === 0 ? null : (
    <span
      key={last.nth}
      aria-hidden="true"
      // Not as text, which would run into the score for whatever reads that.
      data-by={signed(last.by)}
      className="score-gain z-10 before:content-[attr(data-by)] absolute top-0 left-full ml-0.75 rounded-full bg-white px-1 text-sm/6 text-[#1c1c1c] shadow"
    />
  );
}

const SUITS: ClearingSuit[] = ['fox', 'rabbit', 'mouse', 'frog'];
export function Power({ crafting }: { crafting: SeatView['crafting'] }) {
  const some = SUITS.filter((suit) => (crafting[suit] ?? 0) > 0);
  if (some.length === 0) return <>none</>;
  const isTight = some.length === SUITS.length;
  return (
    <span className={`flex ${isTight ? 'gap-0.75' : 'gap-1.5'}`}>
      {some.map((suit) => (
        <span key={suit} className="inline-flex items-center gap-0.5">
          <SuitIcon suit={suit} className={isTight ? 'size-4' : 'size-4.5'} />
          <span className="sr-only">{suitName(suit)} </span>
          <span className="text-base leading-5 font-bold">{crafting[suit]}</span>
        </span>
      ))}
    </span>
  );
}

function Crafted({ seat, onCard }: Pick<SeatProps, 'seat' | 'onCard'>) {
  const { faction, items: held, play, boxes } = seat;
  const { usesItems } = factionUi(faction);
  const items = usesItems ? [] : held;
  if (usesItems && held.length > 0) {
    return <>{play.length > 0 && <CraftedList items={[]} {...{ play, boxes, onCard }} />}</>;
  }
  if (items.length + play.length === 0) return null;
  return <CraftedList {...{ items, play, boxes, onCard }} />;
}

/** From this many items on, they are drawn smaller. */
const MANY = 7;

/** The same items lie on each other. Names are whole while there is room, because they say what a player can do. */
function CraftedList({
  items,
  play,
  boxes,
  onCard,
}: Pick<SeatView, 'items' | 'play' | 'boxes'> & Pick<SeatProps, 'onCard'>) {
  const sorted = items.toSorted((a, b) => a.item.localeCompare(b.item));
  const size = items.length < MANY ? 'size-5.5' : 'size-5';
  return (
    <ul
      aria-label="Crafted"
      data-only-cards={items.length === 0 || undefined}
      data-many={play.length + new Set(items.map((i) => i.item)).size / 2 > 4 || undefined}
      className="crafted-list relative z-20 flex max-w-full flex-wrap items-center gap-x-1 gap-y-0.5"
    >
      {sorted.map(({ id, item, exhausted }, i) => (
        <li
          key={id}
          data-item={id}
          title={itemName(item)}
          className={`shrink-0 ${sorted[i - 1]?.item === item ? '-ml-3.5' : ''}`}
        >
          <TakeableItem id={id} item={item} size={`${size} ${exhausted ? 'item-down' : ''}`} />
        </li>
      ))}
      {play.map((card) => (
        <li
          key={card}
          data-chip=""
          data-long={(findCard(card)?.name.length ?? 0) > LONG_CARD || undefined}
          className="min-w-7"
        >
          <CraftedCard card={card} onCard={onCard} holds={countOn({ boxes }, card)} />
        </li>
      ))}
    </ul>
  );
}

/** Such a name can still be told apart when it is cut short. */
const LONG_CARD = 12;

/** Another player's crafted card, which some cards take or discard. */
function CraftedCard({ card, onCard, holds }: Pick<SeatProps, 'onCard'> & { card: CardId; holds: number }) {
  const { decision, draft } = useAsked();
  const stage = decision && stageOf(decision, draft);
  const isThis = (o: Option) =>
    o.from?.at === 'play' && o.subject !== undefined && thingOf(o.subject) === cardThing(card);
  const choice =
    stage?.at === 'choose' && stage.facet === 'subject'
      ? stage.choices.find((c) => isThis(c.options[0]))
      : undefined;
  // If it is the only one there is.
  const only =
    stage?.at === 'start' ? decision?.options.find((o) => isThis(o) && !usedCard(o.action)) : undefined;
  const picks = choice?.picks ?? (only && { id: only.id });
  return (
    <CardChip
      card={card}
      onOpen={onCard}
      holds={holds}
      onChoose={picks && (() => gesture({ type: 'pick', picks }))}
    />
  );
}

/** Another player's crafted item, which can sometimes be taken (Law 9.5.4). */
function TakeableItem({ id, item, size }: Pick<HeldItem, 'id' | 'item'> & { size: string }) {
  const { decision } = useAsked();
  const thing = thingOf({ type: 'item', id, item });
  const option = decision?.options.find(
    (o) => o.action === 'takeItem' && o.subject && thingOf(o.subject) === thing,
  );
  const icon = <ItemIcon item={item} className={size} />;
  if (!option)
    return (
      <>
        {icon}
        <span className="sr-only">{itemName(item)}</span>
      </>
    );
  return (
    <button
      type="button"
      aria-label={option.label}
      className="board-piece board-piece-can min-h-6 min-w-6"
      onClick={() => gesture({ type: 'pick', picks: { id: option.id } })}
    >
      {icon}
    </button>
  );
}
