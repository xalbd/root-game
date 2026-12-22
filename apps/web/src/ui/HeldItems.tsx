import type { HeldItem } from '@root/engine';
import { itemName } from '../lib/names.ts';
import { ItemIcon } from './icons.tsx';

const GROUPS: { title: string; has: (i: HeldItem) => boolean; look: string }[] = [
  { title: 'Face up', has: (i) => !i.damaged && !i.exhausted, look: 'border-ink bg-panel' },
  {
    title: 'Face down',
    has: (i) => !i.damaged && i.exhausted,
    look: 'border-dashed border-edge *:[img]:opacity-45 *:[img]:grayscale',
  },
  { title: 'Damaged', has: (i) => i.damaged, look: 'border-edge *:[img]:opacity-60' },
];

/** Items by what can be done with them. The same ones are next to each other. */
export function HeldItems({ items }: { items: HeldItem[] }) {
  return (
    <dl className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      {GROUPS.map(({ title, has, look }) => {
        const group = items.filter(has).sort((a, b) => a.item.localeCompare(b.item));
        if (group.length === 0) return null;
        return (
          <div key={title} className="flex max-w-full items-center gap-1">
            {/* Their looks say whether they are face up. */}
            <dt className={title === 'Damaged' ? 'text-muted' : 'sr-only'}>{title}</dt>
            <dd className="flex flex-wrap gap-0.5">
              {group.map(({ id, item, damaged, exhausted }) => (
                <span
                  key={id}
                  title={`${itemName(item)}${damaged && exhausted ? ' (face down too)' : ''}`}
                  className={`relative grid size-5.5 place-content-center lg:size-5 rounded border ${look} ${
                    damaged && exhausted ? 'border-dashed' : ''
                  }`}
                >
                  <ItemIcon item={item} className="size-5 lg:size-4.5" />
                  <span className="sr-only">
                    {itemName(item)}
                    {damaged && exhausted && ' (face down too)'},{' '}
                  </span>
                  {damaged && (
                    <svg viewBox="0 0 10 10" className="absolute inset-0 size-full" aria-hidden="true">
                      <path d="M1 9l8-8" stroke="var(--color-ink)" strokeWidth={1.1} />
                    </svg>
                  )}
                </span>
              ))}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
