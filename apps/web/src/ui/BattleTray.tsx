import type { ClearingId, NamedHits, PlayerView, Seat, SideRoll } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import type { FactionUi } from '../factions/types.ts';
import { hitsOf, type LoggedBattle, lossesOf, STEPS, stepOf } from '../lib/battle.ts';
import { actionSpot } from '../lib/drop.ts';
import { count, join, type Names, signed, warriors } from '../lib/names.ts';
import { addressing, spoken } from '../lib/you.ts';
import { championsIn } from './boardGeometry.ts';
import { Die } from './Die.tsx';
import { PieceIcon } from './PieceIcon.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { useDrop } from './useDrag.ts';
import { WithPlaces } from './WithPlaces.tsx';
import { WoodenIcon } from './Wooden.tsx';

interface Props {
  view: PlayerView;
  names: Names;
  /** From the log. One that is over stays in sight until something else happens. */
  latest: LoggedBattle | null;
  /** The next choice is open, and needs the room. */
  isBrief: boolean;
}

/** Both sides, the dice and how far the battle is. An ambush can be put down here. */
export function BattleTray({ view, names, latest, isBrief }: Props) {
  const drop = useDrop(actionSpot('ambush'));
  const { battle } = view;
  const { attacker, defender, at, rolls } = battle ?? (latest?.isOver ? latest : {});
  if (attacker === undefined || defender === undefined || at === undefined) return null;
  if (isBrief && latest) return <Brief battle={latest} names={names} you={view.you} />;
  const to = addressing(names, view.you);
  const step = battle ? stepOf(battle) : STEPS.length;
  const side = (role: 'attacker' | 'defender', seat: Seat) => (
    <Side
      {...{ seat, view, names }}
      role={role === 'attacker' ? 'attacks' : 'defends'}
      roll={rolls?.[role]}
      // Once the dice are rolled, what is left there would look like what they rolled with.
      force={
        battle && !rolls
          ? forceOf(
              view,
              names,
              seat,
              at,
              role === 'attacker' ? [battle.ally ?? []].flat() : (battle.guards ?? []),
            )
          : null
      }
      most={battle?.most[role]}
      sure={battle?.sure?.[role] ?? []}
      stoppedBy={battle?.stoppedBy?.[role]}
      defenseless={
        role === 'attacker' && (rolls ? latest?.defenseless : battle?.defenseless) ? to.seat(defender) : null
      }
      latest={latest}
      isOver={!battle}
    />
  );
  return (
    <section
      {...drop}
      aria-label={battle ? 'Battle' : 'Battle that just ended'}
      className="note grid shrink-0 gap-1.5 px-2.5 py-2"
    >
      <h3 className="text-center font-heading text-base leading-tight">
        <WithPlaces
          text={spoken(
            `${to.seat(attacker)} ${battle ? 'attacks' : 'attacked'} ${to.seat(defender)} in ${names.shortClearing(at)}`,
          )}
        />
      </h3>
      {latest?.ambush && (
        <p className="text-center text-sm leading-tight font-semibold">{ambushText(latest, to)}</p>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-1.5 text-center">
        {side('attacker', attacker)}
        {battle || rolls ? (
          <div className="grid justify-items-center gap-0.5 pt-1">
            <p className="flex gap-1.5">
              <span className="sr-only">{rolls ? 'Dice: ' : 'The dice are not rolled yet: '}</span>
              <Die value={rolls?.attacker.rolled} faction={names.faction(attacker)} />
              <span className="sr-only"> and </span>
              <Die value={rolls?.defender.rolled} faction={names.faction(defender)} />
            </p>
            {rolls && rolls.attacker.rolled !== rolls.defender.rolled && (
              <p className="after-roll max-w-24 text-xs leading-tight text-muted">
                {latest?.swappedBy && `${latest.swappedBy}: `}
                {rolls.attacker.rolled > rolls.defender.rolled ? 'Attacker' : 'Defender'} gets the higher roll
              </p>
            )}
          </div>
        ) : (
          <p className="max-w-20 pt-2 text-xs text-muted">The ambush ended it before the roll</p>
        )}
        {side('defender', defender)}
      </div>
      {battle && battle.stage !== 'end' && (
        <ol
          aria-label="Steps of the battle"
          className="flex justify-between border-t border-line pt-1.5 text-xs max-lg:hidden"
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

/** How it went, in a few lines. The dice still lie on the map. */
function Brief({ battle, names, you }: { battle: LoggedBattle; names: Names; you: Seat | null }) {
  const to = addressing(names, you);
  const { attacker, defender, at, rolls } = battle;
  const did = (seat: Seat, roll: SideRoll | undefined) => {
    const lost = lossText(battle, seat, names);
    // After an ambush, the dice are still to come.
    if (!lost && !roll && !battle.isOver) return null;
    const dealt = roll && `dealt ${count(hitsOf(roll), 'hit')}`;
    return spoken(`${to.seat(seat)} ${[dealt, lost || 'lost nothing'].filter(Boolean).join(' and ')}.`);
  };
  return (
    <section
      aria-label={battle.isOver ? 'Battle that just ended' : 'Battle'}
      className="note shrink-0 px-2.5 py-1.5 text-xs leading-snug"
    >
      <h3 className="font-heading text-sm leading-tight">
        <WithPlaces
          text={spoken(
            `${to.seat(attacker)} ${battle.isOver ? 'attacked' : 'attacks'} ${to.seat(defender)} in ${names.shortClearing(at)}`,
          )}
        />
      </h3>
      {battle.ambush && <p>{ambushText(battle, to)}.</p>}
      {[did(attacker, rolls?.attacker), did(defender, rolls?.defender)].map(
        (line) => line && <p key={line}>{line}</p>,
      )}
    </section>
  );
}

/** Why somebody loses pieces before any dice are rolled (Law 4.3.1). */
function ambushText({ ambush, attacker }: LoggedBattle, to: Names): string {
  if (!ambush) return '';
  const effect = ambush.isFoiled
    ? `, but ${to.seat(attacker)} cancelled it`
    : `: ${count(ambush.hits, 'hit')}`;
  return spoken(`${to.seat(ambush.by)} ${ambush.hits === 2 ? 'played an ambush' : 'ambushed'}${effect}`);
}

/** "lost 2 warriors and a sawmill", or nothing. */
function lossText(battle: LoggedBattle, seat: Seat, names: Names): string {
  const { pieces, items } = lossesOf(battle, seat);
  return [
    pieces.length > 0 && `lost ${join(pieces.map((p) => names.pieces(p)))}`,
    items > 0 && `damaged ${count(items, 'item')}`,
  ]
    .filter(Boolean)
    .join(' and ');
}

function Side({
  seat,
  role,
  view,
  names,
  roll,
  force,
  most,
  sure,
  stoppedBy,
  defenseless,
  latest,
  isOver,
}: Omit<Props, 'isBrief'> & {
  seat: Seat;
  role: string;
  roll: SideRoll | undefined;
  force: string | null;
  most: number | undefined;
  /** Hits that come on top of what is rolled. */
  sure: readonly NamedHits[];
  stoppedBy: string | undefined;
  /** Who takes an extra hit because they can't fight back, still to be `spoken`. */
  defenseless: string | null;
  isOver: boolean;
}) {
  return (
    <div data-side="" className="grid justify-items-center text-xs leading-tight">
      <PlayerMark faction={names.faction(seat)} className="size-8" />
      <strong className="mt-0.5 line-clamp-2 max-w-full text-center text-sm leading-4 font-semibold wrap-anywhere">
        {names.seat(seat)}
        {seat === view.you && ' (you)'}
      </strong>
      <span className="sr-only">{role}: </span>
      {force && <span className="text-muted">{force}</span>}
      {roll ? (
        <span className="after-roll grid">
          <strong className="text-sm leading-tight font-semibold">Deals {count(hitsOf(roll), 'hit')}</strong>
          {reasonsFor(roll, factionUi(names.faction(seat)), defenseless).map((reason) => (
            <span key={reason} className="text-muted">
              {reason}
            </span>
          ))}
        </span>
      ) : (
        most !== undefined && (
          <span className="grid text-muted">
            {most > 0
              ? `Up to ${count(
                  sure.reduce((n, x) => n + x.count, most + (defenseless ? 1 : 0)),
                  'hit',
                )}`
              : stoppedBy
                ? `${stoppedBy}: rolls no hits`
                : 'Rolls no hits'}
            {/* Part of that number, so without a plus. */}
            {defenseless && <span>{spoken(`1 because ${defenseless} is defenseless`)}</span>}
            {sure.map((x) => (
              <span key={x.name}>
                {x.count} from {x.name}
              </span>
            ))}
          </span>
        )
      )}
      {latest && <Losses {...{ seat, names, isOver }} battle={latest} />}
    </div>
  );
}

/** More of them are only counted. */
const DRAWN = 6;
/** What a side lost, struck out, and in words. */
function Losses({
  battle,
  seat,
  names,
  isOver,
}: {
  battle: LoggedBattle;
  seat: Seat;
  names: Names;
  isOver: boolean;
}) {
  const { pieces, items } = lossesOf(battle, seat);
  const faction = names.faction(seat);
  if (pieces.length === 0 && items === 0)
    return isOver ? <span className="after-roll mt-1 text-muted">Lost nothing</span> : null;
  const text = [
    pieces.length > 0 && `Lost ${join(pieces.map((p) => names.pieces(p)))}`,
    items > 0 && `Damaged ${count(items, 'item')}`,
  ];
  const drawn = pieces.flatMap(({ kind, name, count }) =>
    Array.from({ length: count }, (_, i) => ({ kind, name, key: `${kind} ${name} ${i}` })),
  );
  return (
    <span className="after-roll mt-0.5 flex flex-wrap items-center justify-center gap-x-1 font-semibold text-[#8f1d16]">
      {drawn.length > 0 && drawn.length <= DRAWN && (
        <span className="flex flex-wrap justify-center gap-0.5">
          {drawn.map(({ kind, name, key }) => (
            <span key={key} className="relative">
              {kind === 'warrior' && name !== kind ? (
                <WoodenIcon {...{ faction, name }} className="size-6" />
              ) : kind === 'warrior' ? (
                <PlayerMark faction={faction} className="size-6" />
              ) : (
                <PieceIcon {...{ faction, kind, name }} className="size-6" />
              )}
              <svg viewBox="0 0 24 24" className="absolute inset-0" aria-hidden="true">
                <path d="M3 21L21 3" stroke="#ffffff" strokeWidth={5} />
                <path d="M3 21L21 3" stroke="#b3261e" strokeWidth={2.5} />
              </svg>
            </span>
          ))}
        </span>
      )}
      {text.filter(Boolean).join('. ')}
    </span>
  );
}

/** "3 warriors and 1 of Dot", or what a faction without warriors fights with. */
function forceOf(view: PlayerView, names: Names, seat: Seat, at: ClearingId, helpers: Seat[]): string {
  const here = view.clearings.find((c) => c.id === at)?.warriors ?? {};
  const own = [...view.seats, ...(view.hirelings ?? [])].find((s) => s.seat === seat);
  const n = here[seat] ?? 0;
  const champions = championsIn(view, seat, { at: 'clearing', clearing: at });
  const rest = n - champions.length;
  const led = join([
    ...champions.map((name) => names.pieces({ seat, kind: 'warrior', name, count: 1 })),
    ...(rest > 0 || champions.length === 0 ? [warriors(rest)] : []),
  ]);
  const force = (own && factionUi(names.faction(seat)).strength?.(own)) ?? led;
  return join([force, ...helpers.map((x) => `${here[x] ?? 0} of ${names.seat(x)}`)].filter(Boolean));
}

/** Why it isn't simply what was rolled. */
function reasonsFor(
  { rolled, capped, stoppedBy, extra, ignored, from = [] }: SideRoll,
  { limit, unarmed = 'No warriors' }: FactionUi,
  defenseless: string | null,
): string[] {
  const named = (sign: 1 | -1) => from.reduce((n, x) => n + Math.max(0, sign * x.count), 0);
  // Games from before the names were recorded have only the numbers.
  const [more, fewer] = [extra - (defenseless ? 1 : 0) - named(1), ignored - named(-1)];
  return [
    capped === 0 && rolled > 0 && `${stoppedBy ?? unarmed}, so no rolled hits`,
    0 < capped &&
      capped < rolled &&
      `Rolled ${rolled}, but only ${limit ? limit.only(capped) : count(capped, 'warrior')}`,
    defenseless && spoken(`+1, ${defenseless} is defenseless`),
    ...from.map((x) => `${signed(x.count)}, ${x.name}`),
    more > 0 && `+${more} extra`,
    fewer > 0 && `−${fewer} ignored`,
  ].filter((reason) => typeof reason === 'string');
}
