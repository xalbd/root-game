import type { Decision, PlayerView } from '@root/engine';
import type { Gesture } from '../lib/choose.ts';
import type { Battle } from '../lib/log.ts';
import { type Names, warriors } from '../lib/names.ts';
import { Reasons } from './Actions.tsx';
import { PlayerMark } from './PlayerMark.tsx';

interface Props {
  decision: Decision;
  battle: Battle;
  view: PlayerView;
  names: Names;
  disabled: boolean;
  onGesture: (g: Gesture) => void;
}

/** Asked in the middle of a battle, often of someone whose turn it isn't, so it shows what is at stake. */
export function BattlePrompt({ decision, battle, view, names, disabled, onGesture }: Props) {
  const here = view.clearings.find((c) => c.id === battle.at)?.warriors ?? {};
  return (
    <div className="grid content-start gap-2.5">
      <h3 tabIndex={-1} className="text-base font-semibold outline-none">
        Battle in {names.clearing(battle.at)}
      </h3>
      <dl className="flex flex-wrap gap-x-6 gap-y-1">
        <Side side="Attacker" seat={battle.attacker} {...{ here, view, names }} />
        <Side side="Defender" seat={battle.defender} {...{ here, view, names }} />
      </dl>
      <Reasons unavailable={decision.unavailable} />
      <fieldset disabled={disabled} className="flex flex-wrap gap-2">
        <legend className="sr-only">Your choices</legend>
        {decision.options.map((o) => (
          <button
            key={o.id}
            type="button"
            className={`btn ${o.subject ? 'btn-main' : ''}`}
            onClick={() => onGesture({ type: 'pick', picks: { id: o.id } })}
          >
            {o.subject?.type === 'card' ? `Play ${names.card(o.subject.card)}` : o.label}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

function Side({
  side,
  seat,
  here,
  view,
  names,
}: {
  side: string;
  seat: number;
  here: Record<number, number>;
} & Pick<Props, 'view' | 'names'>) {
  const faction = view.seats.find((s) => s.seat === seat)?.faction ?? '';
  return (
    <div className="flex items-center gap-2">
      <PlayerMark faction={faction} />
      <div className="leading-tight">
        <dt className="text-xs text-muted">{side}</dt>
        <dd className="text-sm">
          <strong>
            {names.seat(seat)}
            {seat === view.you && ' (you)'}
          </strong>
          : {warriors(here[seat] ?? 0)}
        </dd>
      </div>
    </div>
  );
}
