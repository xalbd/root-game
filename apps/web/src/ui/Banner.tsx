import type { HirelingId, PlayerView, SeatView } from '@root/engine';
import { useEffect } from 'react';
import { clearTurn, tellTurn } from '../lib/notify.ts';
import type { Headline } from '../lib/waiting.ts';
import { boardColor } from './boardColor.ts';
import { HowToPlayButton } from './HowToPlay.tsx';
import { LawRef } from './LawRef.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { WithPlaces } from './WithPlaces.tsx';
import { WoodenIcon } from './Wooden.tsx';

/** Says how things stand on the browser's tab, and in a notification. */
export function useTabTitle({ tone, title, tab }: Headline, isAnswered = false) {
  useEffect(() => {
    document.title = `${tab} · Root`;
  }, [tab]);

  // Once when it becomes theirs to decide, not again for each question that follows.
  const isMine = tone === 'you' && !isAnswered;
  useEffect(() => {
    if (isMine) tellTurn(title);
    else clearTurn();
  }, [isMine, title]);
}

/** So many characters fit beside the phases on a laptop. */
const ONE_LINE = 52;

export function Banner({
  headline,
  turn,
  who,
  hireling,
}: {
  headline: Headline;
  turn: PlayerView['turn'] | null;
  /** Whose turn it is, unless it is over or hasn't begun. */
  who: SeatView | null;
  /** The one that acts now. */
  hireling?: HirelingId | undefined;
}) {
  const { tone, title, detail, lawRef } = headline;
  const isLong = (detail?.length ?? 0) > ONE_LINE;
  const loud = tone === 'you' || tone === 'over';
  return (
    <section
      aria-label="Whose turn it is"
      aria-live="polite"
      className={`flex items-center gap-x-4 rounded-lg border-2 max-lg:min-h-12 max-lg:gap-x-2.5 max-lg:px-2.5 lg:min-h-10 lg:px-4 ${
        loud
          ? 'phases-on-ink border-ink bg-ink text-panel'
          : who
            ? 'faction-board phases-on-board border-[#0005] text-(--on-board)'
            : 'border-track-edge bg-parchment'
      }`}
      style={who && !loud ? boardColor(who) : undefined}
    >
      {who && (
        <span className="-mr-1.5 shrink-0 rounded-full bg-[#f8eed6] p-0.5">
          <PlayerMark faction={who.faction} className="size-6.5" />
        </span>
      )}
      {/* On a phone always as high, so that the map stays where it is. */}
      <div className="max-lg:min-w-0 max-lg:flex-1 lg:contents">
        <h2
          className={`shrink-0 font-bold ${tone === 'you' ? 'text-xl' : 'text-base max-lg:leading-4'} lg:font-heading lg:text-2xl lg:leading-none`}
        >
          {tone === 'you' && <span aria-hidden="true">▶ </span>}
          <WithPlaces text={title} />
        </h2>
        {hireling && <WoodenIcon faction={hireling} className="-mr-2 size-8 max-lg:hidden" />}
        <p
          // All of it is in the panel beside the map. Two small lines are as high as a large one with its margins, so the
          // map stays where it is.
          title={detail}
          className={`max-lg:text-xs max-lg:leading-3.5 lg:line-clamp-2 ${isLong ? 'lg:text-sm lg:leading-4' : 'lg:text-base lg:leading-snug'} ${tone === 'you' ? 'max-lg:hidden' : tone === 'over' ? '' : 'max-lg:line-clamp-2'}`}
        >
          <WithPlaces text={detail ?? ''} />
        </p>
      </div>
      {lawRef && (
        <span className="shrink-0 max-lg:hidden">
          <LawRef rule={lawRef} />
        </span>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-4">
        {tone !== 'over' && turn && <Phases turn={turn} />}
        <HowToPlayButton className="cursor-pointer text-sm underline underline-offset-3 max-lg:hidden" />
      </div>
    </section>
  );
}

export const PHASES = { birdsong: 'Birdsong', daylight: 'Daylight', evening: 'Evening' };

/** Where the turn is, in its three phases. */
function Phases({ turn }: { turn: PlayerView['turn'] }) {
  return (
    <div className="flex items-center gap-2 text-xs max-lg:flex-col max-lg:items-end max-lg:gap-0.5">
      <span className="opacity-85">Turn {turn.number}</span>
      <ol aria-label="Phases of the turn" className="flex overflow-hidden rounded-full border border-current">
        {Object.entries(PHASES).map(([phase, name]) => {
          const isNow = phase === turn.phase;
          return (
            <li
              key={phase}
              aria-current={isNow ? 'step' : undefined}
              className={`px-2.5 py-0.5 ${isNow ? 'phase-now font-bold' : 'opacity-85 max-lg:sr-only'}`}
            >
              {name}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
