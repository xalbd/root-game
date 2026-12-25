import { type HoardTrack, type HundredsSummary, MOODS } from '@root/engine';
import { count, itemName, itemsInText, join, upper } from '../../lib/names.ts';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { reads } from '../../ui/CardZoom.tsx';
import { Fact, Facts } from '../../ui/Facts.tsx';
import { CardIcon, ItemIcon } from '../../ui/icons.tsx';
import type { PanelProps } from '../types.ts';
import { MOOD_WORDS } from './words.ts';

export function HundredsStrip({ seat }: PanelProps) {
  const { mood, hoard, oppressed, points, draw } = seat.summary as HundredsSummary;
  const { short } = MOOD_WORDS[mood];
  return (
    <>
      <p className="flex min-w-0 gap-1 text-xs" {...reads(mood)}>
        <strong className="font-semibold">{MOODS[mood].name}:</strong>
        <span className="truncate in-data-expanded:whitespace-normal in-data-roomy:whitespace-normal">
          {short}
        </span>
      </p>
      {/* What the next Evening brings goes onto a line of its own as a whole, once items take the room. */}
      <div
        className="flex flex-wrap items-center gap-x-4 data-tight:gap-x-2"
        data-tight={hoard.command.items.length + hoard.prowess.items.length > 0 || undefined}
      >
        <Facts>
          {(['command', 'prowess'] as const).map((track) => (
            <TrackFact key={track} track={track} {...hoard[track]} />
          ))}
        </Facts>
        <Facts>
          <Fact
            label="Oppresses"
            title={`Oppresses ${count(oppressed.length, 'clearing')}, which would score ${count(points, 'point')} in the Evening`}
            icon={<LaurelIcon />}
          >
            +{points}
          </Fact>
          <Fact label="Draws" title={`Draws ${count(draw, 'card')} every Evening`} icon={<CardIcon />}>
            +{draw}
          </Fact>
        </Facts>
      </div>
    </>
  );
}

function TrackFact({ track, items, strength }: { track: HoardTrack } & HundredsSummary['hoard'][HoardTrack]) {
  const does = track === 'command' ? 'moves, battles or builds' : 'advances of the warlord';
  const has = items.length > 0 ? `, from ${join(itemsInText(items))}` : '';
  return (
    <div
      className="flex items-center gap-1 whitespace-nowrap"
      title={`${upper(track)}: ${strength} ${does} a turn${has}`}
    >
      <dt className="text-muted">{upper(track)}</dt>
      <dd className="inline-flex items-center gap-0.5">
        <span className="text-base leading-5 font-bold tabular-nums">{strength}</span>
        {items.map((item, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: two of a kind are alike
          <span key={i} className={i > 0 ? '-ml-1.5' : ''}>
            <ItemIcon item={item} className="size-4.5" />
            <span className="sr-only">{itemName(item)} </span>
          </span>
        ))}
      </dd>
    </div>
  );
}
