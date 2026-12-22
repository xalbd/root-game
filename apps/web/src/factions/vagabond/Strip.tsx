import { findQuest, type Relationship, type VagabondSummary } from '@root/engine';
import { itemName, join, suitName } from '../../lib/names.ts';
import { reads } from '../../ui/CardZoom.tsx';
import { Fact, Facts } from '../../ui/Facts.tsx';
import { HeldItems } from '../../ui/HeldItems.tsx';
import { ItemIcon, SuitIcon } from '../../ui/icons.tsx';
import { PlayerMark } from '../../ui/PlayerMark.tsx';
import type { PanelProps } from '../types.ts';
import { RELATIONSHIPS } from './words.ts';

const LOOKS: Partial<Record<Relationship, string>> = {
  hostile: 'border-2 border-ink font-bold',
  allied: 'border-ink bg-ink font-semibold text-panel',
};

export function VagabondStrip({ seat, others, onCard }: PanelProps) {
  const { relationships, quests, itemLimit, draw } = seat.summary as VagabondSummary;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1 lg:gap-0.5">
      <HeldItems items={seat.items} />
      <ul aria-label="Relationships" className="flex gap-1 text-xs">
        {others.map((other) => {
          const { status, aided, needed } = relationships[other.seat] ?? {
            status: 'indifferent' as const,
            aided: 0,
            needed: null,
          };
          return (
            <li
              key={other.seat}
              title={`${other.name}: ${RELATIONSHIPS[status]}${needed === null ? '' : `. Aided ${aided} of ${needed} times this turn for the next step`}`}
              className={`relative flex min-w-0 flex-1 items-center gap-1 rounded border px-1 py-0.5 ${LOOKS[status] ?? 'border-line'}`}
            >
              <PlayerMark faction={other.faction} className="size-4.5" />
              <span className="sr-only">{other.name}: </span>
              <span className="truncate">{RELATIONSHIPS[status]}</span>
              {aided > 0 && needed !== null && (
                // On the edge, because the words need all of the room.
                <span className="absolute right-1 -bottom-1 flex gap-0.5 rounded-full bg-parchment px-0.5 py-px">
                  <span className="sr-only">
                    {aided}/{needed}
                  </span>
                  {Array.from({ length: needed }, (_, i) => (
                    <span
                      // biome-ignore lint/suspicious/noArrayIndexKey: they are all alike
                      key={i}
                      className={`size-1.5 rounded-full border border-ink ${i < aided ? 'bg-ink' : ''}`}
                    />
                  ))}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {quests.open.length > 0 && (
        <ul aria-label="Open quests" className="grid grid-cols-3 gap-1">
          {quests.open.map((id) => (
            <li key={id}>
              <QuestChip id={id} onOpen={onCard} />
            </li>
          ))}
        </ul>
      )}
      <Facts>
        <Fact label="Quests done">{quests.done.length}</Fact>
        <Fact label="Draws" title="Cards drawn each Evening: 1, and 1 for each of up to 3 face-up coins">
          {draw}
        </Fact>
        <Fact label="Holds" title="Items they can carry. Face-up tea, coins and bags on a track don't count">
          {itemLimit}
        </Fact>
      </Facts>
    </div>
  );
}

/** Its suit and the two items it takes. */
function QuestChip({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  const quest = findQuest(id);
  if (!quest) return null;
  const { name, suit, items } = quest;
  return (
    <button
      type="button"
      {...reads(id)}
      className="flex w-full cursor-pointer items-center justify-center gap-1 rounded-full border border-edge bg-panel px-0.5 py-px hover:bg-paper"
      onClick={() => onOpen(id)}
    >
      <SuitIcon suit={suit} className="size-4.5" />
      {items.map((item, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the same item can be needed twice
        <ItemIcon key={i} item={item} className="size-4.5" />
      ))}
      <span className="sr-only">
        {name} ({suitName(suit)}): {join(items.map(itemName))}. Read the quest
      </span>
    </button>
  );
}
