import { usePart } from './boardFaction.ts';

/** What the printed board says in this part of it. The tip of its `Heading` says more. */
export const PartText = ({ part, className = '' }: { part: string; className?: string }) => (
  <p aria-hidden="true" className={`board-brief ${className}`}>
    {(usePart(part) || undefined)?.brief}
  </p>
);
