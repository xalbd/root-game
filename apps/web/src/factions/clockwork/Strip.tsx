import {
  type CardSuit,
  type ClockworkAllianceSummary,
  type ClockworkEyrieSummary,
  type ClockworkMarquiseSummary,
  type Level,
  type SeatView,
  type Suit,
  SYMPATHY_TRACK,
  type VagabotSummary,
} from '@root/engine';
import type { ComponentType, ReactNode } from 'react';
import { count, itemName, suitName } from '../../lib/names.ts';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { CardChip } from '../../ui/CardChip.tsx';
import { reads } from '../../ui/CardZoom.tsx';
import { Fact, Facts } from '../../ui/Facts.tsx';
import { ItemIcon, SuitIcon } from '../../ui/icons.tsx';
import { OnTrack } from '../../ui/OnTrack.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import type { PanelProps } from '../types.ts';
import { type Chosen, changesOf, LEVELS } from './choice.ts';
import { orderOf, summaryOf } from './order.ts';

/** The order and how the bot was set up, below what sets it apart from the others. */
export const botStrip =
  (
    State: ComponentType<PanelProps>,
    suitIn: (seat: SeatView) => CardSuit | null,
    Next?: ComponentType<PanelProps>,
  ): ComponentType<PanelProps> =>
  (props) => {
    const { seat, onCard } = props;
    const order = orderOf(seat);
    const suit = suitIn(seat);
    const changes = changesOf(seat.faction, summaryOf(seat));
    const nameOf = ({ id, name }: Chosen) => (id in LEVELS ? `${name} difficulty` : name);
    return (
      <div className="grid gap-1">
        <State {...props} />
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs empty:hidden">
          {suit && (
            <span className="flex items-center gap-1">
              <span className="text-muted">Order</span>
              {order ? (
                <CardChip card={order} onOpen={onCard} />
              ) : (
                <span title={`It acts in ${suitName(suit).toLowerCase()} clearings`}>
                  <SuitIcon suit={suit} className="size-4.5" />
                  <span className="sr-only">{suitName(suit)}</span>
                </span>
              )}
            </span>
          )}
          {Next && <Next {...props} />}
          {changes.length > 0 && (
            <ul aria-label="Difficulty and traits" className="flex flex-wrap gap-x-1.5">
              {changes.map((chosen) => (
                <li
                  key={chosen.id}
                  {...(chosen.card && reads(chosen.card))}
                  className="font-semibold not-last:after:ml-1.5 not-last:after:font-normal not-last:after:content-['·']"
                >
                  {nameOf(chosen)}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  };

export const Tally = ({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) => (
  <Fact label={label} icon={icon}>
    {children}
  </Fact>
);
const EveningPoints = ({ points, level }: { points: number; level: Level }) => (
  <Fact
    label="Every Evening"
    title={`Points scored each Evening for roosts on the map${level === 'nightmare' ? ', and 1 for Nightmare' : ''}`}
    icon={<LaurelIcon />}
    unit="per turn"
  >
    +{points + (level === 'nightmare' ? 1 : 0)}
  </Fact>
);

export function MarquiseStrip({ seat }: PanelProps) {
  const { tracks } = seat.summary as unknown as ClockworkMarquiseSummary;
  return (
    <ul aria-label="Buildings" className="grid grid-cols-3">
      {(['sawmill', 'workshop', 'recruiter'] as const).map((name) => {
        const { built, points } = tracks[name];
        const words = `${count(built, name)} of 6, for ${count(points, 'point')} when it scores that track`;
        return (
          <li key={name} title={words} className="flex items-center gap-1.5">
            <PieceIcon faction={seat.faction} kind="building" name={name} className="size-6" />
            <span className="sr-only">{words}</span>
            <span aria-hidden="true" className="grid leading-4">
              <OnTrack placed={built} total={6} />
              <span className="flex items-center gap-0.5 text-xs leading-3.5 font-semibold">
                <LaurelIcon />+{points}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function EyrieStrip({ seat }: PanelProps) {
  const { decree, roosts, points, level } = seat.summary as unknown as ClockworkEyrieSummary;
  return (
    <>
      <section aria-label="Decree" className="grid grid-cols-4 gap-1">
        {(['fox', 'mouse', 'rabbit', 'bird'] as const).map((column) => (
          <span
            key={column}
            title={`${count(decree[column], 'card')} in the ${column} column of its Decree`}
            className="flex items-center justify-center gap-1 rounded bg-track"
          >
            <SuitIcon suit={column} className="size-4.5" />
            <strong className="text-base leading-6">{decree[column]}</strong>
          </span>
        ))}
      </section>
      <Facts>
        <Tally
          label="Roosts"
          icon={<PieceIcon faction={seat.faction} kind="building" name="roost" className="size-5" />}
        >
          {roosts}
          <span className="text-xs font-normal"> of 7</span>
        </Tally>
        <EveningPoints points={points} level={level} />
      </Facts>
    </>
  );
}

const SUITS: Suit[] = ['fox', 'rabbit', 'mouse'];
export function AllianceStrip({ seat }: PanelProps) {
  const { bases, sympathy, next } = seat.summary as unknown as ClockworkAllianceSummary;
  const built = SUITS.filter((suit) => bases[suit]);
  return (
    <Facts>
      <Tally
        label="Sympathy on the map"
        icon={<PieceIcon faction={seat.faction} kind="token" name="sympathy" className="size-5" />}
      >
        <span className="font-normal">
          <OnTrack placed={sympathy} total={SYMPATHY_TRACK.points.length} />
        </span>
        {next !== null && (
          <span className="ml-2.5 text-xs" title="What the next one scores">
            <span className="mr-1 font-normal text-muted">Next</span>
            <LaurelIcon />+{next}
          </span>
        )}
      </Tally>
      <Fact label="Bases" unit={built.length === 0 ? 'bases' : undefined}>
        {built.length === 0
          ? '0'
          : built.map((suit) => (
              <span key={suit} title={`The ${suit} base`} className="mr-0.5 inline-block align-[-0.2em]">
                <PieceIcon faction={seat.faction} kind="building" name={`base-${suit}`} className="size-5" />
                <span className="sr-only">{suit} </span>
              </span>
            ))}
      </Fact>
    </Facts>
  );
}

export function VagabotStrip({ seat }: PanelProps) {
  const { most, track } = seat.summary as unknown as VagabotSummary;
  return (
    <>
      <ul aria-label="Items" className="flex flex-wrap gap-0.5">
        {seat.items.map(({ id, item, exhausted, damaged }) => {
          const label = [
            itemName(item),
            exhausted && 'face down',
            damaged && 'damaged',
            track.includes(id) && 'on the Battle Track',
          ]
            .filter(Boolean)
            .join(', ');
          return (
            <li key={id} data-item={id} title={label} className="relative">
              <ItemIcon
                item={item}
                className={`size-5.5 ${exhausted ? 'item-down' : ''} ${damaged ? 'opacity-50' : ''}`}
              />
              {damaged && (
                <span
                  aria-hidden="true"
                  className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full border border-panel bg-[#c1272d]"
                />
              )}
              <span className="sr-only">{label}</span>
            </li>
          );
        })}
      </ul>
      <Facts>
        <Fact
          label="Most hits"
          title="The most hits that it can roll, from its Battle Track"
          unit={most === 1 ? 'hit at most' : 'hits at most'}
        >
          {most}
        </Fact>
      </Facts>
    </>
  );
}
