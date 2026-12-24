import { type KeepersSummary, WAYSTATIONS } from '@root/engine';
import { count } from '../../lib/names.ts';
import { BoardAction, MoveOn } from '../../ui/board/BoardAction.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { BoardPiece } from '../../ui/board/BoardPiece.tsx';
import { CraftedBox } from '../../ui/board/CraftedBox.tsx';
import { DrawAndKeep } from '../../ui/board/DrawAndKeep.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { Phase } from '../../ui/board/Phase.tsx';
import { Step } from '../../ui/board/Step.tsx';
import { CardIcon } from '../../ui/icons.tsx';
import type { PanelProps } from '../types.ts';
import { Relics } from './Relics.tsx';
import { Retinue } from './Retinue.tsx';
import { RELIC_NAMES } from './words.ts';

/** The same parts as the printed board, side by side. */
export function KeepersBoard(props: PanelProps) {
  const { seat, onCard } = props;
  const warriors = seat.supply.warrior ?? 0;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[14rem_minmax(0,1fr)_10rem_6rem] gap-1.5 @min-[60rem]:grid-cols-[16rem_minmax(0,1fr)_12rem_7rem]">
      <Turn {...props} />
      <div className="flex min-h-0 min-w-0 flex-col gap-1.5">
        <Retinue seat={seat} onCard={onCard} />
        <Waystations {...props} />
      </div>
      <Relics seat={seat} />
      <div className="flex min-h-0 flex-col gap-1.5">
        <CraftedBox seat={seat} onCard={onCard} />
        <div className="grid place-items-center">
          <BoardPiece
            seat={seat.seat}
            faction={seat.faction}
            piece="warrior"
            count={warriors}
            label={`${count(warriors, 'warrior')} not on the map`}
          />
        </div>
      </div>
    </div>
  );
}

function Turn({ seat, phase, willDraw }: PanelProps) {
  const { draw } = seat.summary as KeepersSummary;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] content-between gap-1">
      <Phase phase="birdsong" now={phase}>
        <span className="tight-actions flex w-full gap-0.5 *:flex-1">
          <BoardAction action="encamp">Encamp</BoardAction>
          <BoardAction action="decamp">Decamp</BoardAction>
          <BoardAction action="recruit">Recruit</BoardAction>
        </span>
        <MoveOn isTurn={phase === 'birdsong'} />
      </Phase>
      <Phase phase="daylight" now={phase}>
        <BoardAction action="craft" step="1st" className="flex-1">
          Craft
        </BoardAction>
        <span className="flex flex-1 items-center whitespace-nowrap">
          <Step order="2nd" /> Retinue acts
        </span>
        <MoveOn isTurn={phase === 'daylight'} />
      </Phase>
      <Phase phase="evening" now={phase} aside={<DrawAndKeep {...{ seat, draw, willDraw }} />}>
        <span
          className="w-full"
          title="Live Off the Land: every clearing with 4 or more of your warriors loses one (Law 15.6.1)"
        >
          Lose 1 warrior where you have 4 or more
        </span>
        <span className="flex w-full gap-1 *:flex-1 *:justify-center">
          <BoardAction action="shiftRetinue">Shift a card</BoardAction>
          <MoveOn idle="End turn" isTurn={phase === 'evening'} />
        </span>
      </Phase>
    </div>
  );
}

/** Each has a side for two types. On the map, it leaves a card to draw behind. */
function Waystations({ seat, places, clearing }: PanelProps) {
  const own = { seat: seat.seat, faction: seat.faction, className: 'size-7' };
  return (
    <BoardPart aria-label="Waystations" className="board-box flex items-center gap-1 px-1.5 py-1">
      <Heading part="waystations" className="text-sm leading-4">
        Way&shy;stations
      </Heading>
      <ul className="flex flex-1 gap-1">
        {WAYSTATIONS.map(([a, b]) => {
          const sides = [
            { name: `way-${a}-${b}`, relic: a },
            { name: `way-${b}-${a}`, relic: b },
          ];
          const placed = places.find((p) => sides.some((side) => side.name === p.name));
          return (
            <li
              key={a}
              className="board-slot flex h-9 min-w-0 flex-1 items-center justify-evenly"
              title={placed ? `In ${clearing(placed.at)}. Draw 1 more card every Evening.` : 'Not on the map'}
            >
              {placed ? (
                <span className="flex items-center gap-0.5 font-bold">
                  +1 <CardIcon />
                  <span className="sr-only">card, because it is on the map</span>
                </span>
              ) : (
                sides.map(({ name, relic }) => (
                  <BoardPiece
                    key={name}
                    {...own}
                    piece={{ kind: 'building', name }}
                    label={`Waystation for ${RELIC_NAMES[relic].many}`}
                  />
                ))
              )}
            </li>
          );
        })}
      </ul>
    </BoardPart>
  );
}
