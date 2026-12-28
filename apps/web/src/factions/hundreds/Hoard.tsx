import {
  HOARD_LENGTH,
  HOARD_STRENGTH,
  HOARD_TRACKS,
  type HoardTrack,
  type HundredsSummary,
  type SeatView,
} from '@root/engine';
import { count, upper } from '../../lib/names.ts';
import { BoardItem } from '../../ui/board/BoardItem.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { PartText } from '../../ui/board/PartText.tsx';
import { ItemIcon } from '../../ui/icons.tsx';

const SPACES = Array.from({ length: HOARD_LENGTH }, (_, i) => i);

/** Two tracks that fill from the left, and under them how much that comes to. */
export function Hoard({ seat }: { seat: SeatView }) {
  return (
    <BoardPart aria-label="Hoard" className="board-box flex min-h-0 flex-1 flex-col px-1.5 pb-0.5">
      <Heading part="hoard" className="text-sm leading-5">
        The Hoard
      </Heading>
      <PartText part="hoard" />
      <div className="grid min-h-0 flex-1 grid-cols-[4.25rem_repeat(4,minmax(0,1fr))] @min-[66rem]:grid-cols-[5.75rem_repeat(4,minmax(0,1fr))] grid-rows-[1fr_1fr_auto] gap-x-1 gap-y-0.5">
        <TrackRow track="command" seat={seat} />
        <TrackRow track="prowess" seat={seat} />
        <span className="self-center text-[0.6875rem] leading-none text-muted">With items</span>
        {SPACES.map((i) => (
          <strong key={i} className="text-center text-sm leading-4">
            {HOARD_STRENGTH[i + 1]}
          </strong>
        ))}
      </div>
    </BoardPart>
  );
}

function TrackRow({ track, seat }: { track: HoardTrack; seat: SeatView }) {
  const { items, strength } = (seat.summary as HundredsSummary).hoard[track];
  const held = seat.items.filter((x) => HOARD_TRACKS[track].some((item) => item === x.item));
  return (
    <>
      <div className="flex flex-wrap content-center items-center justify-between gap-x-1">
        <Heading part={track} as="h4" className="text-sm leading-4">
          {upper(track)}
        </Heading>
        <strong
          className="grid size-5 @min-[66rem]:size-6 shrink-0 place-content-center rounded-full bg-[#23201a] text-sm leading-none text-[#fffdf8]"
          title={`${upper(track)} ${strength}, with ${count(items.length, 'item')}`}
        >
          {strength}
        </strong>
      </div>
      {SPACES.map((i) => {
        const item = held[i];
        return (
          <span key={i} className="board-slot grid min-h-0 place-content-center rounded">
            {item ? (
              <BoardItem seat={seat.seat} held={item} className="size-6 @min-[66rem]:size-8" />
            ) : (
              <span
                aria-hidden="true"
                className="flex max-w-14 flex-wrap items-center justify-center opacity-30"
              >
                {HOARD_TRACKS[track].map((x) => (
                  <ItemIcon key={x} item={x} className="size-3.5 @min-[66rem]:size-4" />
                ))}
              </span>
            )}
          </span>
        );
      })}
    </>
  );
}

const SCALE = [
  { from: 1, points: 1, text: '1–2' },
  { from: 3, points: 2, text: '3–4' },
  { from: 5, points: 3, text: '5' },
  { from: 6, points: 4, text: '6+' },
];
/** What the clearings they oppress now would score. */
export function Oppress({ seat }: { seat: SeatView }) {
  const { oppressed } = seat.summary as HundredsSummary;
  const current = SCALE.findLast((s) => oppressed.length >= s.from);
  return (
    <BoardPart
      aria-label="Oppress"
      className="board-box px-1.5 pb-0.5 text-[0.6875rem] whitespace-nowrap @min-[66rem]:text-xs"
    >
      <div className="flex items-center gap-1.5">
        <Heading part="oppress" className="text-sm leading-4.5">
          Oppress
        </Heading>
        <PartText part="oppress" className="flex-1 whitespace-normal" />
        <strong>{oppressed.length}</strong>
      </div>
      <span className="flex flex-wrap justify-between">
        {SCALE.map(({ text, points, from }) => (
          <span
            key={from}
            className={`rounded px-0.5 ${current?.from === from ? 'bg-[#ffe08a] text-[#23201a]' : ''}`}
            aria-current={current?.from === from || undefined}
          >
            {text} <LaurelIcon />
            <strong>+{points}</strong>
          </span>
        ))}
      </span>
    </BoardPart>
  );
}
