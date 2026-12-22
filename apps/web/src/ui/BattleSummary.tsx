import type { BattleView, PlayerView } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { type Names, warriors } from '../lib/names.ts';
import { PlayerMark } from './PlayerMark.tsx';

interface Props {
  battle: BattleView;
  view: PlayerView;
  names: Names;
}

/** What is at stake, for everyone and above whatever is being asked. */
export function BattleSummary({ battle, view, names }: Props) {
  const { attacker, defender, ally, at, dice, hits } = battle;
  const here = view.clearings.find((c) => c.id === at)?.warriors ?? {};
  const strength = (seat: number) => {
    const own = view.seats.find((s) => s.seat === seat);
    return (own && factionUi(own.faction).strength?.(own)) ?? warriors(here[seat] ?? 0);
  };
  const side = (role: string, seat: number, takes: number | undefined) => (
    <div className="flex items-center gap-2">
      <PlayerMark faction={names.faction(seat)} />
      <div className="min-w-0 text-[0.8125rem] leading-tight">
        <dt className="sr-only">{role}</dt>
        <dd>
          <strong className="font-semibold">
            {names.seat(seat)}
            {seat === view.you && ' (you)'}
          </strong>{' '}
          <span aria-hidden="true" className="text-xs text-muted">
            {role === 'Attacker' ? 'attacks' : 'defends'}
          </span>
          <br />
          {strength(seat)}
          {seat === attacker && ally !== null && ` and ${here[ally] ?? 0} of ${names.seat(ally)}`}
          {takes !== undefined && (
            <>
              , takes <strong className="font-semibold">{takes === 1 ? '1 hit' : `${takes} hits`}</strong>
            </>
          )}
        </dd>
      </div>
    </div>
  );
  return (
    <section
      aria-label="Battle"
      className="grid gap-1.5 rounded-lg border border-edge bg-paper px-2.5 py-1.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Battle in {names.clearing(at)}</h3>
        {dice && (
          <p className="flex items-center gap-1 text-xs text-muted">
            Dice
            {dice
              .toSorted((a, b) => b - a)
              .map((n, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: two dice
                <Die key={i} value={n} />
              ))}
          </p>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-x-3">
        {side('Attacker', attacker, hits?.defender)}
        {side('Defender', defender, hits?.attacker)}
      </dl>
    </section>
  );
}

const Die = ({ value }: { value: number }) => (
  <span className="grid size-6 place-content-center rounded border-2 border-ink bg-panel text-sm font-bold text-ink tabular-nums">
    {value}
  </span>
);
