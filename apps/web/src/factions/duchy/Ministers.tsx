import {
  type DuchySummary,
  MINISTER_RANKS,
  MINISTERS,
  type Minister,
  type MinisterRank,
  type SeatView,
  SWAY,
} from '@root/engine';
import { useId } from 'react';
import { cardArt } from '../../lib/art.ts';
import { count } from '../../lib/names.ts';
import { gesture } from '../../lib/store.ts';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { PartText } from '../../ui/board/PartText.tsx';
import { Tip } from '../../ui/board/Tip.tsx';
import { useAsked } from '../../ui/board/useAsked.ts';
import { reads } from '../../ui/CardZoom.tsx';
import { CardIcon, ChosenMark, CrownIcon } from '../../ui/icons.tsx';
import { DEEDS, ministersOf, RANK_NAMES } from './words.ts';

/** All nine, a row for each rank. Those who were swayed stand in full colour under a crown. */
export function Ministers({ seat }: { seat: SeatView }) {
  return (
    <BoardPart aria-label="Ministers" className="board-box flex min-h-0 flex-col px-1.5 pb-1">
      <div className="flex items-center gap-1.5 pb-0.5">
        <Heading part="ministers" className="text-sm leading-5">
          Ministers
        </Heading>
        <PartText part="ministers" className="flex-1" />
      </div>
      <div className="grid min-h-0 flex-1 grid-rows-3 gap-1">
        {MINISTER_RANKS.map((rank) => (
          <div key={rank} className="grid min-h-0 grid-cols-[3.75rem_repeat(3,minmax(0,1fr))] gap-1">
            <Rank rank={rank} seat={seat} />
            {ministersOf(rank).map((id) => (
              <MinisterTile key={id} id={id} seat={seat} />
            ))}
          </div>
        ))}
      </div>
    </BoardPart>
  );
}

/** What swaying one of them takes and scores, and the crowns that are left for it. */
function Rank({ rank, seat }: { rank: MinisterRank; seat: SeatView }) {
  const { left, lost } = (seat.summary as DuchySummary).crowns[rank];
  const { cards, points } = SWAY[rank];
  const total = ministersOf(rank).length;
  return (
    <div
      className="text-xs leading-tight"
      title={`${RANK_NAMES[rank]}: reveal ${cards} cards to sway one, and score ${count(points, 'point')}. ${count(left, 'crown')} left${lost > 0 ? `, ${lost} out of the game` : ''}.`}
    >
      <h4 className="font-heading text-sm leading-4">{RANK_NAMES[rank]}</h4>
      <p className="whitespace-nowrap">
        {cards} <CardIcon className="inline h-3.5 align-[-0.2em]" />
        <span className="sr-only"> cards to sway one, for</span> <LaurelIcon />
        <strong>+{points}</strong>
      </p>
      <p className="flex gap-0.5">
        <span className="sr-only">
          Crowns left: {left}
          {lost > 0 && `, out of the game: ${lost}`}
        </span>
        {Array.from({ length: total }, (_, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: they are all alike
            key={i}
            className={i < left ? '' : 'opacity-20'}
          >
            <CrownIcon className="h-3" />
          </span>
        ))}
      </p>
    </div>
  );
}

function MinisterTile({ id, seat }: { id: Minister; seat: SeatView }) {
  const { decision, draft } = useAsked();
  const { swayed, turn, atRisk } = seat.summary as DuchySummary;
  const tip = useId();
  const { name } = MINISTERS[id];
  const { short, text, law } = DEEDS[id];
  const isSwayed = swayed.includes(id);
  const isDone = turn?.worked.includes(id) ?? false;
  const option = decision?.options.find((o) => [`minister:${id}`, `sway:${id}`, `lose:${id}`].includes(o.id));
  const why = decision?.unavailable.find((u) => u.note === name);
  const isChosen = option !== undefined && draft.steps.some((s) => s.id === option.id);
  const does =
    option?.action === 'sway' ? 'Sway' : option?.action === 'lose' ? 'Let go' : option ? 'Act' : null;
  const said = isDone ? 'Has acted' : short;
  return (
    <span className="group/tip relative flex min-w-0">
      <button
        type="button"
        aria-disabled={!option}
        aria-pressed={option ? isChosen : undefined}
        aria-label={`${does ? `${does}: ` : ''}${name} ${said}, ${isSwayed ? 'swayed' : 'not swayed'}`}
        aria-describedby={tip}
        className={`flex min-h-0 min-w-0 flex-1 items-center gap-0.5 overflow-hidden @min-[66rem]:gap-1 rounded border text-left ${
          isSwayed ? 'border-[#8c6a2e] bg-[#fffdf8] text-[#23201a]' : 'border-dashed border-[#b79256]'
        } ${option ? (isChosen ? 'board-piece-on' : 'board-piece-can cursor-pointer') : ''}`}
        onClick={() => {
          if (!option) return;
          gesture({ type: 'cancel' });
          if (!isChosen) gesture({ type: 'pick', picks: { id: option.id } });
        }}
      >
        <Face id={id} className={`h-full w-3.5 @min-[66rem]:w-8 ${isSwayed ? '' : 'opacity-55 grayscale'}`} />
        <span className="min-w-0 flex-1 py-0.5 pr-0.5 text-[0.6875rem] leading-[1.15]">
          <strong className="block font-heading text-[0.6875rem] leading-[1.1] font-normal @min-[66rem]:text-[0.8125rem]">
            {name}
          </strong>{' '}
          <span className={isDone ? 'text-[#5c564a]' : ''}>{said}</span>
        </span>
        {isSwayed && (
          <span className="absolute top-0.5 left-0.5 rounded-full bg-[#fffdf8] p-0.5 [--color-ink:#23201a]">
            <CrownIcon className="h-2.5" />
          </span>
        )}
        {isDone && <ChosenMark className="right-0.5 bottom-0.5 size-4" />}
      </button>
      <Tip
        id={tip}
        {...(why && !option && { reason: why })}
        {...(atRisk.includes(id) && { note: 'Leaves if a building is removed now.' })}
        explained={{ text, law }}
      />
    </span>
  );
}

/** The face on the card. Pointing at it shows the card whole. */
export const Face = ({ id, className }: { id: Minister; className: string }) => (
  <span
    {...reads(id)}
    aria-hidden="true"
    className={`block shrink-0 ${className}`}
    style={{
      backgroundImage: `url("${cardArt(id)}")`,
      backgroundSize: '165%',
      backgroundPosition: '50% 27%',
    }}
  />
);
