import type { PlayerView } from '@root/engine';
import { type LogGroup, markOf } from '../lib/log.ts';
import { PlayerMark } from './PlayerMark.tsx';
import { WithCards } from './WithCards.tsx';

/** While looking back: what had just been done, in large print, where the question is while playing. */
export function WhatHappened({ group, view }: { group: LogGroup | undefined; view: PlayerView }) {
  const faction = group && markOf(group, view);
  return (
    <div className="grid gap-2">
      {group && (
        <div className="flex items-start gap-2">
          {faction && <PlayerMark faction={faction} className="size-8" />}
          <div className="grid min-w-0 flex-1 gap-1">
            {group.lines.map(({ text, touched }, i) => (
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
      <p className="text-sm text-muted">
        This is how the table looked then. Go back to now to play on. Nobody else sees that you are looking
        back.
      </p>
    </div>
  );
}
