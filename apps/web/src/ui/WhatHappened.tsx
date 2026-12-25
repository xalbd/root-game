import type { PlayerView } from '@root/engine';
import { type LogGroup, markOf } from '../lib/log.ts';
import { PlayerMark } from './PlayerMark.tsx';
import { WithCards } from './WithCards.tsx';

interface Props {
  group: LogGroup | undefined;
  view: PlayerView;
  /** The panel of the battle lies above it, so this only says what that doesn't. */
  hasTray: boolean;
}

/** While looking back: what had just been done, in large print, where the question is while playing. */
export function WhatHappened({ group, view, hasTray }: Props) {
  const lines = group?.lines.filter((l) => !(hasTray && l.isOnTray)) ?? [];
  // Without the first line, what follows can be somebody else's doing.
  const faction = group && lines[0] === group.lines[0] && markOf(group, view);
  return (
    <div className="grid gap-2">
      {lines.length > 0 && (
        <div className="flex items-start gap-2">
          {faction && <PlayerMark faction={faction} className="size-8" />}
          <div className="grid min-w-0 flex-1 gap-1">
            {lines.map(({ text, touched }, i) => (
              <p
                // biome-ignore lint/suspicious/noArrayIndexKey: two lines can say the same
                key={i}
                data-to-you={(view.you !== null && touched?.includes(view.you)) || undefined}
                className={i === 0 ? 'leading-snug font-semibold' : 'text-sm leading-snug'}
              >
                <WithCards text={text} />
              </p>
            ))}
          </div>
        </div>
      )}
      <p className="text-xs text-muted">Nobody else sees that you are looking back.</p>
    </div>
  );
}
