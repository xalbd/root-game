import { MINISTERS, type Minister } from '@root/engine';
import { ChosenMark } from '../../ui/icons.tsx';
import { Face } from './Ministers.tsx';

/** As many as fit in one row with their names. */
const ROW = 3;

/** On the small board: the ministers a player has, by name. The titles say what each of them does. */
export function Swayed({ ministers }: { ministers: { id: Minister; title: string; isDone?: boolean }[] }) {
  const isLow = ministers.length > ROW;
  return (
    <ul
      aria-label="Swayed ministers"
      className={isLow ? 'grid min-w-0 grid-cols-3 gap-0.5 text-[0.6875rem]' : 'flex min-w-0 gap-1 text-xs'}
    >
      {ministers.map(({ id, title, isDone }) => (
        <li
          key={id}
          title={title}
          className={`relative flex min-w-0 flex-1 items-center gap-1 overflow-hidden rounded border border-line bg-panel pr-1 ${isLow ? 'h-5' : 'h-7'}`}
        >
          <Face id={id} className={`h-full ${isLow ? 'w-5' : 'w-7'}`} />
          <span className="truncate font-semibold">
            {/* "Duchess of Mud" is whole only where there is room. */}
            {ministers.length < ROW ? MINISTERS[id].name : MINISTERS[id].name.replace(/ of .*/, '')}
          </span>
          {isDone && (
            <>
              <span className="sr-only">, has acted</span>
              <ChosenMark className="bottom-0 left-0 size-3.5" />
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
