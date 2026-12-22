import type { BattleView, PlayerView } from '@root/engine';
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
  const side = (role: string, seat: number, takes: number | undefined) => (
    <div className="flex items-center gap-2">
      <PlayerMark faction={names.faction(seat)} />
      <div className="text-sm leading-tight">
        <dt className="text-xs text-muted">{role}</dt>
        <dd>
          <strong className="font-semibold">
            {names.seat(seat)}
            {seat === view.you && ' (you)'}
          </strong>
          : {warriors(here[seat] ?? 0)}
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
    <section aria-label="Battle" className="grid gap-1.5 rounded-lg border border-edge bg-paper px-3 py-2">
      <h3 className="text-sm font-semibold">Battle in {names.clearing(at)}</h3>
      <dl className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
        {side('Attacker', attacker, hits?.defender)}
        {side('Defender', defender, hits?.attacker)}
        {dice && (
          <div className="flex items-center gap-2">
            <dt className="sr-only">Dice</dt>
            <dd className="flex gap-1">
              {dice.map((n, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: two dice
                <Die key={i} value={n} />
              ))}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}

const Die = ({ value }: { value: number }) => (
  <span className="grid size-8 place-content-center rounded-md border-2 border-ink bg-panel text-lg font-bold tabular-nums">
    {value}
  </span>
);
