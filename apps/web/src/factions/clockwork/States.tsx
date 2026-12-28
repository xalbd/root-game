import {
  type ClockworkAllianceSummary,
  type ClockworkEyrieSummary,
  type ClockworkMarquiseSummary,
  SYMPATHY_TRACK,
  type VagabotSummary,
} from '@root/engine';
import { cardArt } from '../../lib/art.ts';
import { count } from '../../lib/names.ts';
import { BoardItem } from '../../ui/board/BoardItem.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { PartText } from '../../ui/board/PartText.tsx';
import { ScrollList } from '../../ui/board/ScrollList.tsx';
import { reads } from '../../ui/CardZoom.tsx';
import { SuitIcon } from '../../ui/icons.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import { WithPlaces } from '../../ui/WithPlaces.tsx';
import { SUITS } from '../cult/words.ts';
import type { PanelProps } from '../types.ts';
import { charactersOf } from './choice.ts';
import { SmallTrack } from './SmallTrack.tsx';

const BUILDINGS = [
  ['sawmill', 'Sawmills', 'fox'],
  ['workshop', 'Workshops', 'rabbit'],
  ['recruiter', 'Recruiters', 'mouse'],
] as const;
export function MarquiseState({ seat }: PanelProps) {
  const { tracks } = seat.summary as unknown as ClockworkMarquiseSummary;
  return (
    <BoardPart aria-label="Buildings" className="board-box flex flex-1 flex-col px-2 pb-1">
      <Heading part="tracks" className="text-sm leading-5">
        Buildings
      </Heading>
      <ul className="grid flex-1 content-evenly gap-1">
        {BUILDINGS.map(([name, title, suit]) => {
          const { built, points } = tracks[name];
          return (
            <li key={name}>
              <span
                title={`Scores ${count(points, 'point')} in the Evening of a turn with this suit`}
                className="flex items-center gap-1 text-xs leading-4 font-semibold"
              >
                <SuitIcon suit={suit} className="size-4" /> {title}
                <span className="sr-only">
                  : {built} of 6 built, for {count(points, 'point')}
                </span>
              </span>
              <SmallTrack
                {...{ faction: seat.faction, kind: 'building', name }}
                placed={built}
                points={[0, 1, 2, 3, 4, 5]}
                isStanding
              />
            </li>
          );
        })}
      </ul>
    </BoardPart>
  );
}

export function EyrieState({ seat, onCard }: PanelProps) {
  const { decree, viziers, roosts, points } = seat.summary as unknown as ClockworkEyrieSummary;
  return (
    <>
      <BoardPart aria-label="Decree" className="board-box flex min-h-0 flex-1 flex-col px-1.5 pb-1">
        <Heading part="decree" className="text-sm leading-5">
          Decree
        </Heading>
        <div className="grid min-h-0 flex-1 grid-cols-4 gap-1">
          {(['fox', 'mouse', 'rabbit', 'bird'] as const).map((column) => {
            const cards = seat.piles[column]?.cards ?? [];
            return (
              <section key={column} aria-label={`${column} column`} className="flex min-h-0 flex-col gap-0.5">
                <span className="flex items-center justify-center gap-0.5">
                  <SuitIcon suit={column} className="size-4.5" />
                  <strong className="text-base leading-5">{decree[column]}</strong>
                </span>
                <ScrollList className="grid content-start gap-0.5">
                  {column === 'bird' && viziers > 0 && (
                    <li
                      title={`${count(viziers, 'Loyal Vizier')}, which always stay`}
                      className="rounded-sm border border-[#23201a] bg-[#fffdf8] text-center text-[0.625rem] leading-3.5 text-[#23201a]"
                    >
                      {viziers}× Vizier
                    </li>
                  )}
                  {cards.map((card) => (
                    <li key={card} className="h-5">
                      <button
                        type="button"
                        {...reads(card)}
                        className="block h-full w-full cursor-pointer overflow-hidden rounded-sm border border-[#23201a]"
                        onClick={() => onCard(card)}
                      >
                        <img
                          src={cardArt(card)}
                          alt={card.replace(/-\d+$/, '')}
                          className="w-full -translate-y-0.5"
                        />
                      </button>
                    </li>
                  ))}
                </ScrollList>
              </section>
            );
          })}
        </div>
      </BoardPart>
      <BoardPart aria-label="Roosts" className="board-box px-2 pb-1 text-xs">
        <Heading part="roosts" className="text-sm leading-5">
          Roosts
          <span className="sr-only">
            : {roosts} of 7 on the map, for {count(points, 'point')} every Evening
          </span>
        </Heading>
        <SmallTrack
          {...{ faction: seat.faction, kind: 'building', name: 'roost' }}
          placed={roosts}
          points={[0, 1, 2, 3, 4, 5, 6]}
          isStanding
        />
      </BoardPart>
    </>
  );
}

export function AllianceState({ seat, clearing }: PanelProps) {
  const { bases, sympathy, next } = seat.summary as unknown as ClockworkAllianceSummary;
  return (
    <>
      <BoardPart aria-label="Bases" className="board-box px-2 pb-1.5">
        <Heading part="bases" className="text-sm leading-5">
          Bases
        </Heading>
        <ul className="flex justify-around text-xs">
          {SUITS.map((suit) => (
            <li key={suit} className={`grid justify-items-center ${bases[suit] ? '' : 'opacity-45'}`}>
              <PieceIcon faction={seat.faction} kind="building" name={`base-${suit}`} className="size-9" />
              {bases[suit] ? <WithPlaces text={clearing(bases[suit])} /> : 'None yet'}
            </li>
          ))}
        </ul>
        <PartText part="bases" className="mt-1" />
      </BoardPart>
      <BoardPart aria-label="Sympathy" className="board-box flex-1 px-2 pb-1 text-xs">
        <Heading part="sympathy" className="text-sm leading-5">
          Sympathy
          <span className="sr-only">
            : {sympathy} of {SYMPATHY_TRACK.points.length} on the map
            {next !== null && `, the next one scores ${count(next, 'point')}`}
          </span>
        </Heading>
        <SmallTrack
          {...{ faction: seat.faction, kind: 'token', name: 'sympathy' }}
          placed={sympathy}
          points={SYMPATHY_TRACK.points}
        />
        <PartText part="sympathy" className="mt-1" />
      </BoardPart>
    </>
  );
}

/** Rootbotics 7.2.4. Without any, it can roll 1 hit. */
const BATTLE_TRACK = [
  { needed: 6, brings: 'Up to 2 hits' },
  { needed: 9, brings: 'Up to 3 hits' },
  { needed: 12, brings: '1 extra, attacking' },
];
export function VagabotState({ seat, onCard }: PanelProps) {
  const { character, quest, track, most } = seat.summary as unknown as VagabotSummary;
  const who = charactersOf(seat.faction).find((x) => x.id === character);
  const onTrack = seat.items.filter((x) => track.includes(x.id));
  const rest = seat.items.filter((x) => !track.includes(x.id));
  const list = (name: string, part: string, items: typeof rest, size: string) => (
    <BoardPart aria-label={name} className="board-box flex min-h-0 flex-col px-1.5 pb-1">
      <Heading part={part} className="text-xs leading-4.5">
        {name}
      </Heading>
      <ScrollList className="flex min-h-6 flex-wrap content-start gap-1">
        {items.map((held) => (
          <li key={held.id}>
            <BoardItem seat={seat.seat} held={held} className={size} />
          </li>
        ))}
      </ScrollList>
    </BoardPart>
  );
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_5rem] gap-1.5">
      <div className="grid min-h-0 grid-rows-[minmax(0,1.6fr)_minmax(0,1fr)_auto] gap-1.5">
        {list(
          'Items',
          'satchel',
          rest.filter((x) => !x.damaged),
          'size-6',
        )}
        {list(
          'Damaged',
          'damaged',
          rest.filter((x) => x.damaged),
          'size-6',
        )}
        <BoardPart
          aria-label="Battle Track"
          className="board-box px-1.5 py-0.5 text-xs"
          title={`Can roll up to ${count(most, 'hit')}`}
        >
          <Heading part="track" className="text-xs leading-3.5">
            Battle Track
          </Heading>
          <ul className="flex justify-between gap-0.5 text-center text-[0.625rem] leading-2.75">
            {BATTLE_TRACK.map(({ needed, brings }, i) => {
              const held = onTrack[i];
              return (
                <li key={needed} className="grid justify-items-center">
                  {held ? (
                    <BoardItem seat={seat.seat} held={held} className="size-5.5" />
                  ) : (
                    <span
                      title={`With ${needed} undamaged items`}
                      className="grid size-5.5 place-content-center rounded-sm border border-dashed border-current text-[0.625rem] opacity-70"
                    >
                      {needed}
                    </span>
                  )}
                  {brings}
                </li>
              );
            })}
          </ul>
        </BoardPart>
      </div>
      <div className="grid min-h-0 content-start gap-1.5">
        {who?.card && (
          <img
            src={cardArt(who.card)}
            alt={`${who.name}. ${who.text}`}
            {...reads(who.card)}
            className="w-full rounded-md shadow"
          />
        )}
        {quest && (
          <button
            type="button"
            {...reads(quest)}
            className="min-h-0 cursor-pointer overflow-hidden rounded-md shadow"
            onClick={() => onCard(quest)}
          >
            <img src={cardArt(quest)} alt={`Quest: ${quest}`} className="w-full" />
          </button>
        )}
      </div>
    </div>
  );
}
