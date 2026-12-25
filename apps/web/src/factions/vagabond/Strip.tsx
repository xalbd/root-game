import { findQuest, type Relationship, type VagabondSummary } from '@root/engine';
import { itemName, join, suitName } from '../../lib/names.ts';
import { reads } from '../../ui/CardZoom.tsx';
import { HeldItems } from '../../ui/HeldItems.tsx';
import { ItemIcon, SuitIcon } from '../../ui/icons.tsx';
import { PlayerMark } from '../../ui/PlayerMark.tsx';
import type { PanelProps } from '../types.ts';
import { RELATIONSHIPS } from './words.ts';

const LOOKS: Partial<Record<Relationship, string>> = {
  hostile: 'border-ink bg-ink font-semibold text-panel',
  indifferent: 'border-transparent text-muted',
};

export function VagabondStrip({ seat, others, onCard }: PanelProps) {
  const { relationships, quests } = seat.summary as VagabondSummary;
  // Not the other Vagabond (Law 9.2.9).
  const related = others.filter((x) => relationships[x.seat]);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1 lg:gap-0.75">
      <HeldItems items={seat.items} />
      {related.length > IN_WORDS ? (
        <Chart others={related} relationships={relationships} />
      ) : (
        <Row others={related} relationships={relationships} />
      )}
      {quests.open.length > 0 && (
        <ul aria-label="Open quests" className="grid grid-cols-3 gap-1">
          {quests.open.map((id) => (
            <li key={id}>
              <QuestChip id={id} onOpen={onCard} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type Props = Pick<PanelProps, 'others'> & Pick<VagabondSummary, 'relationships'>;
type Standing = VagabondSummary['relationships'][number];
const inWords = (name: string, { status, aided, needed }: Standing) =>
  `${name}: ${RELATIONSHIPS[status]}${needed === null ? '' : `. Aided ${aided} of ${needed} times this turn for the next step`}`;

/** Up to so many others, there is room for a word beside each. */
const IN_WORDS = 3;
const NONE: Standing = { status: 'indifferent', aided: 0, needed: null };

function Row({ others, relationships }: Props) {
  return (
    <ul aria-label="Relationships" className="flex gap-1 text-xs">
      {others.map((other) => {
        const { status, aided, needed } = relationships[other.seat] ?? NONE;
        return (
          <li
            key={other.seat}
            title={inWords(other.name, { status, aided, needed })}
            className={`relative flex min-w-0 flex-1 items-center gap-1 rounded border px-1 py-0.5 ${LOOKS[status] ?? 'border-ink bg-panel font-semibold'}`}
          >
            <PlayerMark faction={other.faction} className="size-4.5" />
            <span className="sr-only">{other.name}: </span>
            <span className="truncate">{RELATIONSHIPS[status]}</span>
            <Aided {...{ aided, needed }} />
          </li>
        );
      })}
    </ul>
  );
}

/** As on the chart of the real board: each step once, with everyone who is there. */
function Chart({ others, relationships }: Props) {
  const steps = Map.groupBy(others, (o) => (relationships[o.seat] ?? NONE).status);
  return (
    <ul aria-label="Relationships" className="flex flex-wrap gap-1 text-xs">
      {(Object.keys(RELATIONSHIPS) as Relationship[]).map((status) => {
        const here = steps.get(status);
        return (
          here && (
            <li
              key={status}
              className={`flex items-center gap-1 rounded border px-1 py-0.5 ${LOOKS[status] ?? 'border-ink bg-panel font-semibold'}`}
            >
              {RELATIONSHIPS[status]}
              <span className="sr-only">: </span>
              {here.map((o) => {
                const standing = relationships[o.seat] ?? NONE;
                return (
                  <span key={o.seat} className="relative" title={inWords(o.name, standing)}>
                    <PlayerMark faction={o.faction} className="size-4.5" />
                    <span className="sr-only">{o.name} </span>
                    <Aided {...standing} />
                  </span>
                );
              })}
            </li>
          )
        );
      })}
    </ul>
  );
}

/** On the edge, because the words need all of the room. */
const Aided = ({ aided, needed }: Pick<Standing, 'aided' | 'needed'>) =>
  aided > 0 &&
  needed !== null && (
    <span className="absolute -right-0.5 -bottom-1.5 flex gap-0.5 rounded-full bg-parchment px-0.5 py-px">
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
  );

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
