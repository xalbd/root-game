import type { ClearingId, PlayerView, PublicEvent, Seat, SideRoll } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { type FoughtBattle, hitsOf, STEPS, stepOf } from '../lib/battle.ts';
import { actionSpot } from '../lib/drop.ts';
import { count, join, type Names, warriors } from '../lib/names.ts';
import { Die } from './Die.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { useDrop } from './useDrag.ts';

interface Props {
  view: PlayerView;
  names: Names;
  /** The battle that just ended, shown until something else happens. */
  fought: FoughtBattle | null;
}

/** Both sides, the dice and how far the battle is. An ambush can be put down here. */
export function BattleTray({ view, names, fought }: Props) {
  const drop = useDrop(actionSpot('ambush'));
  const { battle } = view;
  const { attacker, defender, at, rolls } = battle ?? fought ?? {};
  if (attacker === undefined || defender === undefined || at === undefined) return null;
  const step = battle ? stepOf(battle) : STEPS.length;
  const side = (role: 'attacker' | 'defender', seat: Seat) => (
    <Side
      {...{ seat, view, names }}
      isOver={!battle}
      role={role === 'attacker' ? 'attacks' : 'defends'}
      roll={rolls?.[role]}
      force={
        battle
          ? forceOf(view, names, seat, at, role === 'attacker' ? battle.ally : null)
          : lossesOf(fought?.events ?? [], seat, names)
      }
      most={battle?.most[role]}
    />
  );
  return (
    <section
      {...drop}
      aria-label={battle ? 'Battle' : 'Battle that just ended'}
      className="panel grid shrink-0 gap-1.5 px-2.5 py-2"
    >
      <h3 className="text-center font-heading text-base leading-tight">
        {names.seat(attacker)} {battle ? 'attacks' : 'attacked'} {names.seat(defender)} in{' '}
        {names.shortClearing(at)}
      </h3>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-1.5 text-center">
        {side('attacker', attacker)}
        {battle || rolls ? (
          <div className="grid justify-items-center gap-0.5 pt-1">
            <p className="flex gap-1.5">
              <span className="sr-only">{rolls ? 'Dice: ' : 'The dice are not rolled yet: '}</span>
              <Die value={rolls?.attacker.rolled} />
              <span className="sr-only"> and </span>
              <Die value={rolls?.defender.rolled} />
            </p>
            {rolls && rolls.attacker.rolled !== rolls.defender.rolled && (
              <p className="after-roll max-w-24 text-xs leading-tight text-muted">
                {rolls.attacker.rolled > rolls.defender.rolled ? 'Attacker' : 'Defender'} gets the higher roll
              </p>
            )}
          </div>
        ) : (
          <p className="max-w-20 pt-2 text-xs text-muted">The ambush ended it before the roll</p>
        )}
        {side('defender', defender)}
      </div>
      {battle && (
        <ol
          aria-label="Steps of the battle"
          className="flex justify-between border-t border-line pt-1.5 text-xs"
        >
          {STEPS.map((name, i) => (
            <li
              key={name}
              aria-current={i === step ? 'step' : undefined}
              className={`rounded-full px-2 py-0.5 ${i === step ? 'bg-ink font-semibold text-panel' : i < step ? 'text-muted line-through' : 'text-muted'}`}
            >
              {name}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Side({
  seat,
  role,
  view,
  names,
  roll,
  force,
  most,
  isOver,
}: Pick<Props, 'view' | 'names'> & {
  seat: Seat;
  role: string;
  roll: SideRoll | undefined;
  force: string;
  most: number | undefined;
  isOver: boolean;
}) {
  return (
    <div className="grid justify-items-center text-xs leading-tight">
      <PlayerMark faction={names.faction(seat)} className="size-8" />
      <strong className="mt-0.5 max-w-full truncate text-sm font-semibold">
        {names.seat(seat)}
        {seat === view.you && ' (you)'}
      </strong>
      <span className="sr-only">{role}: </span>
      <span className={isOver ? 'order-last' : 'text-muted'}>{force}</span>
      {roll ? (
        <span className="after-roll grid">
          <strong className="font-semibold">Deals {count(hitsOf(roll), 'hit')}</strong>
          <span className="text-muted">{reasonFor(roll, factionUi(names.faction(seat)).unarmed)}</span>
        </span>
      ) : (
        most !== undefined && (
          <span className="text-muted">
            {most === 0 ? 'Rolls no hits' : `Rolls up to ${count(most, 'hit')}`}
          </span>
        )
      )}
    </div>
  );
}

/** "3 warriors and 1 of Dot", or what a faction without warriors fights with. */
function forceOf(view: PlayerView, names: Names, seat: Seat, at: ClearingId, ally: Seat | null): string {
  const here = view.clearings.find((c) => c.id === at)?.warriors ?? {};
  const own = view.seats.find((s) => s.seat === seat);
  const force = (own && factionUi(own.faction).strength?.(own)) ?? warriors(here[seat] ?? 0);
  return ally === null ? force : `${force} and ${here[ally] ?? 0} of ${names.seat(ally)}`;
}

function lossesOf(events: PublicEvent[], seat: Seat, names: Names): string {
  const pieces = events.flatMap((e) =>
    e.type === 'piecesRemoved' && e.cause === 'battle' ? e.pieces.filter((p) => p.seat === seat) : [],
  );
  const items = events.flatMap((e) =>
    e.type === 'itemsChanged' && e.seat === seat && e.damaged ? e.ids : [],
  );
  const lost = [...Map.groupBy(pieces, (p) => `${p.kind}:${p.name}`).values()].map((same) =>
    names.pieces({ ...(same[0] as (typeof pieces)[number]), count: sum(same) }),
  );
  const parts = [
    lost.length > 0 && `Lost ${join(lost)}`,
    items.length > 0 && `Damaged ${count(items.length, 'item')}`,
  ];
  return parts.filter(Boolean).join('. ') || 'Lost nothing';
}
const sum = (groups: { count: number }[]) => groups.reduce((n, g) => n + g.count, 0);

/** Why it isn't simply what was rolled. */
function reasonFor({ rolled, capped, extra, ignored }: SideRoll, unarmed = 'No warriors'): string | null {
  const parts = [
    capped === 0 && rolled > 0 && `${unarmed}, so no rolled hits`,
    0 < capped && capped < rolled && `Rolled ${rolled}, only ${capped} can hit`,
    extra > 0 && `+${extra} extra`,
    ignored > 0 && `−${ignored} ignored`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : null;
}
