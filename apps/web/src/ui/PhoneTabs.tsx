import type { ReactNode } from 'react';

/** What a phone shows below the map, one at a time. A larger screen has room for all of it. */
export type Tab = 'actions' | 'cards' | 'board' | 'players' | 'log' | 'room';

interface Props {
  tab: Tab;
  /** Folded away, so that the map gets all the room. */
  folded: boolean;
  hand: number | null;
  hasBoard: boolean;
  /** Something has to be decided. */
  asked: boolean;
  onTab: (tab: Tab) => void;
}

export function PhoneTabs({ tab, folded, hand, hasBoard, asked, onTab }: Props) {
  const tabs: [Tab, ReactNode][] = [
    ['actions', asked ? 'Actions •' : 'Actions'],
    ...(hand === null ? [] : [['cards', `Cards (${hand})`] satisfies [Tab, ReactNode]]),
    ...(hasBoard ? [['board', 'Board'] satisfies [Tab, ReactNode]] : []),
    ['players', 'Players'],
    ['log', 'Log'],
    ['room', 'Room'],
  ];
  return (
    <nav aria-label="Below the map" className="flex gap-1 [grid-area:tabs] lg:hidden">
      {tabs.map(([id, name]) => {
        const isOpen = id === tab && !folded;
        return (
          <button
            key={id}
            type="button"
            data-zone={id === 'cards' ? 'hand' : undefined}
            aria-pressed={isOpen}
            title={isOpen ? 'Press again to see more of the map' : undefined}
            className={`min-h-11 flex-auto cursor-pointer rounded-md border px-0.5 text-[0.8125rem] font-medium whitespace-nowrap ${
              isOpen ? 'border-ink bg-ink text-panel' : 'border-edge bg-panel'
            }`}
            onClick={() => onTab(id)}
          >
            {name}
          </button>
        );
      })}
    </nav>
  );
}
