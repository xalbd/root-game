import { type ReactNode, useId } from 'react';
import { usePart } from './boardFaction.ts';
import { Tip } from './Tip.tsx';

/** What a part of a faction board is called. Pointing at it says what the part is for. */
export function Heading({
  part,
  as: Tag = 'h3',
  className = '',
  children,
}: {
  /** Its name in the faction's `parts`. */
  part: string;
  /** A `span` inside the heading of a table. */
  as?: 'h3' | 'h4' | 'span';
  className?: string;
  children: ReactNode;
}) {
  const tip = useId();
  const explained = usePart(part);
  return (
    <div className="group/tip relative">
      <Tag
        aria-describedby={explained && tip}
        className={`font-heading ${explained ? 'board-heading' : ''} ${className}`}
      >
        {children}
      </Tag>
      {explained && <Tip id={tip} explained={explained} />}
    </div>
  );
}
