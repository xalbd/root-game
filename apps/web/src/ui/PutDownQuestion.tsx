import type { Decision, Option, PlayerView } from '@root/engine';
import { type Draft, type Gesture, stageOf, type Warning } from '../lib/choose.ts';
import { useHeld } from '../lib/drag.ts';
import { type Names, warriors } from '../lib/names.ts';
import { StageBody, title } from './Actions.tsx';
import { besidePoint } from './besidePoint.ts';

interface Props {
  decision: Decision | undefined;
  draft: Draft;
  view: PlayerView;
  names: Names;
  warning: Warning;
  disabled: boolean;
  onGesture: (g: Gesture) => void;
}

/** What is still open after something was put down, such as which card to spend, right where it was put. */
export function PutDownQuestion({ decision, draft, view, names, warning, disabled, onGesture }: Props) {
  const { putAt } = useHeld();
  if (!putAt || !decision || draft.decisionId !== decision.id || draft.steps.length === 0) return null;
  const stage = stageOf(decision, draft);
  const faction = names.faction(decision.seat);
  return (
    <section
      aria-label="What you put down"
      data-asks=""
      className="fixed z-40 grid w-max max-w-72 gap-2 rounded-lg border-2 border-ink bg-panel p-2.5 shadow-lg"
      style={besidePoint(putAt, 14)}
    >
      {/* The button of a confirmation already says all of it. */}
      {stage.at === 'confirm' ? (
        <Sides option={stage.option} you={decision.seat} view={view} names={names} />
      ) : (
        <p className="text-sm font-semibold">{title(stage, names, faction)}</p>
      )}
      <fieldset disabled={disabled} className="grid gap-2">
        <legend className="sr-only">Your choices</legend>
        <StageBody {...{ stage, decision, names, warning, faction, onGesture }} />
        <button type="button" className="btn w-fit" onClick={() => onGesture({ type: 'cancel' })}>
          Cancel
        </button>
      </fieldset>
    </section>
  );
}

/** Who would fight whom. */
function Sides({
  option: { action, to, target },
  you,
  view,
  names,
}: Pick<Props, 'view' | 'names'> & { option: Option; you: number }) {
  if (action !== 'battle' || target === undefined || to?.at !== 'clearing') return null;
  const there = view.clearings.find((c) => c.id === to.clearing)?.warriors ?? {};
  return (
    <ul className="text-sm">
      {[you, target].map((seat) => (
        <li key={seat}>
          {names.seat(seat)}: {warriors(there[seat] ?? 0)}
        </li>
      ))}
    </ul>
  );
}
