import {
  CHARACTERS,
  type Character,
  findQuest,
  type HeldItem,
  type Item,
  POINTS_FOR_AIDING_ALLY,
  type Relationship,
  STEPS,
  type VagabondSummary,
} from '@root/engine';
import type { CSSProperties, ReactNode } from 'react';
import { cardArt } from '../../lib/art.ts';
import { cardThing } from '../../lib/choose.ts';
import { seatSpot } from '../../lib/drop.ts';
import { count, itemName, itemsInText, join, suitName } from '../../lib/names.ts';
import { countOn } from '../../lib/onCards.ts';
import { gesture } from '../../lib/store.ts';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardItem } from '../../ui/board/BoardItem.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { DrawAndKeep } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { PartText } from '../../ui/board/PartText.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { PickCard } from '../../ui/board/PickCard.tsx';
import { ScrollList } from '../../ui/board/ScrollList.tsx';
import { SmallChoice } from '../../ui/board/SmallChoice.tsx';
import { Step } from '../../ui/board/Step.tsx';
import { useAction } from '../../ui/board/useAsked.ts';
import { reads } from '../../ui/CardZoom.tsx';
import { ItemIcon, SuitIcon } from '../../ui/icons.tsx';
import { PlayedCard, usePlayed } from '../../ui/PlayedCard.tsx';
import { PlayerMark } from '../../ui/PlayerMark.tsx';
import { useDrop } from '../../ui/useDrag.ts';
import type { PanelProps } from '../types.ts';
import { RELATIONSHIPS, SPECIAL, specialAction, specialLabel } from './words.ts';

/** With more characters than this to choose from, their cards would be too small to see. */
const WHOLE_CARDS = 6;
/** With no more than this, there is room for all that their special action does. */
const ROOMY = 3;

/** The same parts as the printed board, side by side. */
export function VagabondBoard(props: PanelProps) {
  const { seat, onCard } = props;
  const { character } = seat.summary as VagabondSummary;
  const { options } = useAction('chooseCharacter');
  const { usable, rest } = usePlayed(seat.play);
  const crafted = [...usable, ...rest];
  if (options.length > 0 && options.length <= WHOLE_CARDS) {
    return (
      <BoardPart aria-label="Choose your character" className="flex min-h-0 flex-1 justify-center gap-1.5">
        {options.map((o) => {
          const { name, items } = CHARACTERS[o.id as Character];
          const special = SPECIAL[o.id as Character];
          return (
            <PickCard
              key={o.id}
              option={o}
              card={o.id}
              art={cardArt(o.id)}
              name={name}
              gives={
                <>
                  <span className="sr-only">With {join(itemsInText(items))}. </span>
                  <span aria-hidden="true" className="my-0.5 flex justify-center gap-1">
                    {items.map((item, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: some have two of an item
                      <ItemIcon key={i} item={item} className="size-6" />
                    ))}
                  </span>
                </>
              }
              text={
                options.length <= ROOMY ? (
                  `${special.name}: ${special.text}`
                ) : (
                  <>
                    {special.short}
                    <span className="sr-only">
                      . {special.name}: {special.text}
                    </span>
                  </>
                )
              }
            />
          );
        })}
      </BoardPart>
    );
  }
  if (options.length > 0) {
    return (
      <BoardPart
        aria-label="Choose your character"
        className="grid min-h-0 flex-1 auto-rows-fr grid-cols-6 gap-1"
      >
        {options.map((o) => {
          const { name, items } = CHARACTERS[o.id as Character];
          const special = SPECIAL[o.id as Character];
          return (
            <SmallChoice
              key={o.id}
              {...{ option: o, name, items }}
              card={o.id}
              short={special.short}
              text={`${special.name}: ${special.text}`}
            />
          );
        })}
      </BoardPart>
    );
  }
  return (
    <div
      className={`grid min-h-0 flex-1 grid-cols-[6rem_21.5rem_minmax(0,1fr)_6.75rem] grid-rows-[auto_minmax(0,1fr)] gap-1.5 ${
        crafted.length > 0
          ? '@min-[66rem]:grid-cols-[6.5rem_28rem_minmax(0,1fr)_8rem]'
          : '@min-[66rem]:grid-cols-[9.5rem_28rem_minmax(0,1fr)_8rem]'
      }`}
    >
      <div className={`col-start-1 row-start-1 ${crafted.length > 0 ? '' : '@min-[66rem]:row-end-3'}`}>
        {character && (
          <img
            src={cardArt(character)}
            alt={`${CHARACTERS[character].name}. ${SPECIAL[character].name}: ${SPECIAL[character].text}`}
            {...reads(character)}
            className="w-full rounded-md shadow"
          />
        )}
      </div>
      <Phases {...props} />
      <div className="col-start-3 row-span-full flex min-h-0 flex-col gap-1.5">
        <Items seat={seat} />
        <Relationships {...props} />
      </div>
      {crafted.length > 0 && (
        // Below the character, which then is smaller.
        <BoardPart
          aria-label="Crafted"
          className="board-box col-start-1 row-start-2 row-end-2 flex min-h-0 flex-col items-center px-0.5 pb-1"
        >
          <Heading part="crafted" className="text-sm leading-5">
            Crafted{crafted.length > 4 && ` ${crafted.length}`}
          </Heading>
          <ScrollList className="relative flex w-full flex-1 flex-col gap-px p-0.5">
            {crafted.map((card) => (
              <li key={card} className="flex max-h-7.5 min-h-4.75 flex-1">
                <PlayedCard
                  card={card}
                  onOpen={onCard}
                  isLow={crafted.length > 1}
                  holds={countOn(seat, card)}
                />
              </li>
            ))}
          </ScrollList>
        </BoardPart>
      )}
      <div className="-col-start-2 row-span-full flex min-h-0 flex-col">
        <Quests {...props} />
      </div>
    </div>
  );
}

const BASE_REFRESH = 3;
const REFRESH_PER_TEA = 2;
function Phases({ seat, phase, willDraw }: PanelProps) {
  const { character, draw, itemLimit } = seat.summary as VagabondSummary;
  const teas = onTracks(seat.items).tea.length;
  return (
    <div className="col-start-2 row-span-full flex min-h-0 flex-col justify-between">
      <Phase phase="birdsong" now={phase} isLow>
        <span className="flex-1 leading-3.5">
          <Step order="1st" /> Turn {BASE_REFRESH + REFRESH_PER_TEA * teas} items face up (3, and 2 per tea).{' '}
          <Step order="2nd" /> Slip: may move for free, also into a forest.
        </span>
        <MoveOn isTurn={phase === 'birdsong'} />
      </Phase>
      <Phase phase="daylight" now={phase}>
        <div className="tight-actions grid w-full grid-cols-[1.1fr_1fr_1fr] gap-0.5">
          <Act action="move" item="boot">
            Move
          </Act>
          <Act action="battle" item="sword">
            Battle
          </Act>
          <Act action="explore" item="torch">
            Explore
          </Act>
          <Act action="aid" any="any">
            Aid
          </Act>
          <Act action="quest" any="2">
            Quest
          </Act>
          <Act action="strike" item="crossbow">
            Strike
          </Act>
        </div>
        <div className="tight-actions grid w-full grid-cols-[0.8fr_1fr_1.5fr] gap-0.5">
          <Act action="repair" item="hammer">
            Repair
          </Act>
          <Act action="craft" item="hammer">
            Craft
          </Act>
          {character && (
            <Act action={specialAction(character)} {...costOf(SPECIAL[character].cost)}>
              {specialLabel(character)}
            </Act>
          )}
        </div>
      </Phase>
      <Phase phase="evening" now={phase} isLow>
        <span className="flex-1 leading-3.5">
          <Step order="1st" /> In a forest, repair all. <Step order="2nd" />{' '}
          <span className="inline-block first-letter:uppercase">
            <DrawAndKeep {...{ seat, draw, itemLimit, willDraw }} />
          </span>
        </span>
        <MoveOn idle="End turn" isTurn={phase !== null && phase !== 'birdsong'} />
      </Phase>
    </div>
  );
}

const costOf = (cost: (typeof SPECIAL)[Character]['cost']) =>
  cost === 'torch' || cost === 'sword' ? { item: cost } : { any: cost };
const ANY_IN_WORDS: Record<string, string> = { any: 'any item', '2': '2 items', card: 'a card' };
/** With the item it takes. */
function Act({
  action,
  item,
  any,
  children,
}: {
  action: string;
  item?: Item;
  any?: string;
  children: ReactNode;
}) {
  return (
    <BoardAction action={action}>
      {item && (
        <>
          <ItemIcon item={item} className="size-4.5" />
          <span className="sr-only">{itemName(item)}: </span>
        </>
      )}
      {any && (
        <>
          <span
            aria-hidden="true"
            className="rounded-sm border border-current px-0.5 text-[0.6875rem] leading-3.5"
          >
            {any}
          </span>
          <span className="sr-only">{ANY_IN_WORDS[any]}: </span>
        </>
      )}
      {children}
    </BoardAction>
  );
}

const TRACK_SPACES = 3;
const TRACKS = [
  { item: 'tea', title: 'Refresh', does: 'Each turns 2 more items face up in Birdsong', each: 2 },
  { item: 'coins', title: 'Draw', does: 'Each draws 1 more card every Evening', each: 1 },
  { item: 'bag', title: 'Carry', does: 'Each lets you hold 2 more items', each: 2 },
] as const;

/** Law 9.2.5.1: up to three each of these lie on their own track while they are face up and undamaged. */
function onTracks(items: HeldItem[]): Record<(typeof TRACKS)[number]['item'], HeldItem[]> {
  const on = (item: Item) =>
    items.filter((i) => i.item === item && !i.exhausted && !i.damaged).slice(0, TRACK_SPACES);
  return { tea: on('tea'), coins: on('coins'), bag: on('bag') };
}

/** As large as fits in one row, for as many as `--n`. If they would be too small, they go in several, of
 * at least four where the board is narrow. */
const ONE_ROW =
  'size-[max(clamp(1.25rem,calc((100cqw-0.75rem)/4-0.375rem),1.5rem),min(2.5rem,calc((100cqw-0.75rem)/var(--n)-0.375rem)))]';
const inOneRow = (items: HeldItem[]) => ({ '--n': items.length }) as CSSProperties;
/** One row of these fits beside a satchel of the usual width. */
const DAMAGED_IN_SIGHT = 3;
function Items({ seat }: Pick<PanelProps, 'seat'>) {
  const tracks = onTracks(seat.items);
  const placed = new Set(Object.values(tracks).flat());
  const rest = seat.items.filter((i) => !placed.has(i)).sort((a, b) => a.item.localeCompare(b.item));
  const damaged = rest.filter((i) => i.damaged);
  const satchel = rest.filter((i) => !i.damaged);
  const isNarrow = damaged.length > DAMAGED_IN_SIGHT;
  return (
    <div
      className={`grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] gap-1.5 ${isNarrow ? 'grid-cols-2' : 'grid-cols-[1.6fr_1fr]'}`}
    >
      <BoardPart aria-label="Satchel" className="@container board-box flex min-h-0 flex-col px-2 pb-1">
        <Heading part="satchel" className="text-sm leading-5">
          Satchel
        </Heading>
        <PartText part="satchel" />
        <ScrollList
          style={inOneRow(satchel)}
          className="relative flex flex-1 flex-wrap content-start gap-x-1.5 gap-y-0.5 -mx-1 -mb-1 px-2 py-1.5"
        >
          {satchel.map((held) => (
            <li key={held.id}>
              <BoardItem seat={seat.seat} held={held} className={ONE_ROW} />
            </li>
          ))}
        </ScrollList>
      </BoardPart>
      <BoardPart aria-label="Damaged" className="@container board-box flex min-h-0 flex-col px-1.5 pb-1">
        <Heading part="damaged" className="text-sm leading-5">
          Damaged
        </Heading>
        <PartText part="damaged" />
        <ScrollList
          style={inOneRow(damaged)}
          className="relative flex flex-wrap content-start gap-x-1.5 gap-y-0.5 -mx-1 -mb-1 px-2 py-1.5"
        >
          {damaged.map((held) => (
            <li key={held.id}>
              <BoardItem seat={seat.seat} held={held} className={ONE_ROW} />
            </li>
          ))}
        </ScrollList>
      </BoardPart>
      <div className="board-box col-span-2 flex justify-between px-2 pb-1">
        {TRACKS.map(({ item, title, does, each }) => (
          <BoardPart key={item} aria-label={title} title={does}>
            <h4 className="font-heading text-xs leading-4">
              {title} <span className="font-sans text-[0.6875rem]">+{each} each</span>
            </h4>
            <div className="flex gap-1">
              {Array.from({ length: TRACK_SPACES }, (_, i) => {
                const held = tracks[item][i];
                return held ? (
                  <BoardItem key={held.id} seat={seat.seat} held={held} className="size-6" />
                ) : (
                  // biome-ignore lint/suspicious/noArrayIndexKey: the spaces of the board
                  <span key={i} className="rounded-sm border border-dashed border-[#a68a56]">
                    <ItemIcon item={item} className="size-6 opacity-20 grayscale" />
                  </span>
                );
              })}
            </div>
          </BoardPart>
        ))}
      </div>
    </div>
  );
}

/** From one space to the next, with what reaching it scores. */
function Relationships({ seat, others }: PanelProps) {
  const { relationships } = seat.summary as VagabondSummary;
  const stepTo = (status: Relationship) => Object.values(STEPS).find((step) => step.to === status);
  return (
    <BoardPart
      aria-label="Relationships"
      className="board-box grid grid-cols-[0.95fr_1.4fr_1.05fr_1.05fr_1.25fr] text-center"
    >
      {(Object.keys(RELATIONSHIPS) as Relationship[]).map((status) => {
        const step = stepTo(status);
        const points = step?.points ?? (status === 'allied' ? POINTS_FOR_AIDING_ALLY : null);
        const here = others.filter((x) => relationships[x.seat]?.status === status);
        return (
          <div
            key={status}
            title={step && `Aid them ${count(step.aids, 'time')} in one turn to move them here (Law 9.2.9.1)`}
            className={`min-w-0 border-[#c9a86a] not-last:border-r ${status === 'hostile' ? 'bg-[#e9bfb4] text-[#23201a]' : ''}`}
          >
            <Heading part={status} as="h4" className="text-xs leading-4.5 whitespace-nowrap">
              <span className={status.startsWith('friendly') ? 'sr-only' : ''}>{RELATIONSHIPS[status]}</span>
              {points !== null && (
                <span className="font-sans text-[0.6875rem] font-semibold"> +{points}</span>
              )}
            </Heading>
            <div className="flex min-h-8 items-center">
              {step && <AidTag aids={step.aids} isNarrow={here.length > 1} />}
              <ul className="flex min-w-0 flex-1 justify-center gap-0.5">
                {here.map((x) => (
                  <Other
                    key={x.seat}
                    {...x}
                    {...relationships[x.seat]}
                    isNarrow={here.length > 1 && status !== 'indifferent'}
                  />
                ))}
              </ul>
            </div>
          </div>
        );
      })}
    </BoardPart>
  );
}

/** The black number between two spaces of the printed chart, as an arrow, since they only move to the right. */
const AidTag = ({ aids, isNarrow }: { aids: number; isNarrow: boolean }) => (
  <span
    aria-hidden="true"
    className={`grid h-6.5 shrink-0 content-center bg-ink text-[0.6875rem] leading-2.75 font-semibold text-paper [clip-path:polygon(0_0,76%_0,100%_50%,76%_100%,0_100%)] ${isNarrow ? 'w-4.5 pr-1' : 'w-7 pr-1.5'}`}
  >
    {!isNarrow && <span>Aid</span>}
    <span>{aids}×</span>
  </span>
);

/** Putting a card on them aids them, as on their panel. */
function Other({
  seat,
  faction,
  name,
  aided = 0,
  needed = null,
  isNarrow,
}: PanelProps['others'][number] & {
  aided?: number;
  needed?: number | null;
  /** Shares a narrow column with others. */
  isNarrow: boolean;
}) {
  const drop = useDrop(seatSpot(seat));
  const isUnderWay = aided > 0 && needed !== null;
  const isSmall = isNarrow || isUnderWay;
  return (
    <li
      {...drop}
      title={isUnderWay ? `${name}: aided ${aided} of ${needed} times this turn` : name}
      className={`flex min-w-0 items-center rounded text-[0.6875rem] font-semibold ${isSmall ? 'flex-col justify-center leading-2.5 nth-3:-ml-1.5' : ''}`}
    >
      <PlayerMark faction={faction} className={isNarrow ? 'size-4' : isSmall ? 'size-4.5' : 'size-5.5'} />
      <span className="sr-only">{name}</span>
      {isUnderWay && !isNarrow && (
        <span>
          {aided}/{needed}
        </span>
      )}
      {isUnderWay && isNarrow && (
        <span className={`mt-0.5 flex ${needed > 2 ? 'gap-px' : 'gap-0.5'}`}>
          <span className="sr-only">
            aided {aided} of {needed} times
          </span>
          {Array.from({ length: needed }, (_, i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: they only differ by their place
              key={i}
              aria-hidden="true"
              className={`size-1 rounded-full border border-ink ${i < aided ? 'bg-ink' : ''}`}
            />
          ))}
        </span>
      )}
    </li>
  );
}

function Quests({ seat, onCard }: PanelProps) {
  const { quests } = seat.summary as VagabondSummary;
  return (
    <BoardPart aria-label="Quests" className="board-box flex min-h-0 flex-1 flex-col gap-1 px-1.5 pb-1.5">
      <Heading part="quests" className="flex items-baseline justify-between text-sm leading-5">
        Quests
        <span className="font-sans text-[0.6875rem] font-medium">{quests.done.length} done</span>
      </Heading>
      <ul aria-label="Open quests" className="flex min-h-0 flex-1 flex-col gap-1">
        {quests.open.map((id) => (
          <li key={id} className="flex min-h-0 flex-1 flex-col">
            <OpenQuest id={id} onRead={() => onCard(id)} />
          </li>
        ))}
      </ul>
    </BoardPart>
  );
}

/** Clicking one that can be completed does so, if need be with other items. Any other opens it to read. */
function OpenQuest({ id, onRead }: { id: string; onRead: () => void }) {
  const ways = [useAction('quest'), useAction('improvise'), useAction('con')].flatMap((way) => way.options);
  const drop = useDrop(cardThing(id));
  const quest = findQuest(id);
  if (!quest) return null;
  const { name, suit, items } = quest;
  const way = ways.find((o) => o.subject?.type === 'card' && o.subject.card === id)?.action;
  return (
    <button
      type="button"
      {...drop}
      {...reads(id)}
      className={`grid min-h-0 flex-1 cursor-pointer content-center justify-items-center gap-0.5 rounded-md border border-t-4 bg-[#fffdf8] px-1 text-[#23201a] ${way ? 'board-piece-can' : ''}`}
      style={{ borderColor: `var(--color-suit-${suit})` }}
      onClick={() => {
        if (!way) return onRead();
        gesture({ type: 'cancel' });
        gesture({ type: 'pick', picks: { action: way, subject: cardThing(id) } });
      }}
    >
      <span className="w-full truncate text-xs font-semibold">{name}</span>
      <span className="flex items-center gap-1">
        <SuitIcon suit={suit} className="size-4.5" />
        {items.map((item, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the same item can be needed twice
          <ItemIcon key={i} item={item} className="size-5" />
        ))}
      </span>
      <span className="sr-only">
        ({suitName(suit)}): {join(items.map(itemName))}. {way ? 'Complete the quest' : 'Read the quest'}
        {way && way !== 'quest' ? ' with other items' : ''}
      </span>
    </button>
  );
}
