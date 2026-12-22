import type { Decision, Option, PlayerView } from '@root/engine';
import { type Draft, type Gesture, stageOf, type Warning } from '../lib/choose.ts';
import { useHeld } from '../lib/drag.ts';
import { type Names, warriors } from '../lib/names.ts';
import { isAnsweredOnTheTable } from '../lib/onTable.ts';
import { StageBody, title } from './Actions.tsx';
import { aboveBoard, besideClearing } from './besidePoint.ts';
import { useIsPhone } from './useIsPhone.ts';

interface Props {
  decision: Decision | undefined;
  draft: Draft;
  view: PlayerView;
  names: Names;
  warning: Warning;
  disabled: boolean;
  onGesture: (g: Gesture) => void;
}

/** Whether something is still open that this asks. Then nothing else needs to. */
export function useIsAskedOnTheSpot(decision: Decision | undefined, draft: Draft, view: PlayerView): boolean {
  const { putAt, held } = useHeld();
  const isPhone = useIsPhone();
  if (isPhone || !putAt || held || !decision || draft.decisionId !== decision.id) return false;
  if (draft.steps.length === 0 && !draft.look) return false;
  return !isAnsweredOnTheTable(stageOf(decision, draft), view);
}

/** What is still open after a click or after something was put down, such as whether to battle, right where it was. */
export function OnTheSpot({ decision, draft, view, names, warning, disabled, onGesture }: Props) {
  const { putAt } = useHeld();
  const isOpen = useIsAskedOnTheSpot(decision, draft, view);
  if (!isOpen || !putAt || !decision) return null;
  const stage = stageOf(decision, draft);
  const faction = names.faction(decision.seat);
  const usesItems = stage.at === 'spread' && stage.spread.some((s) => s.subject?.type === 'item');
  return (
    <section
      aria-label="Your choice, here"
      data-asks=""
      data-on-the-spot=""
      className="fixed z-40 grid w-max max-w-72 gap-2 rounded-lg border-2 border-ink bg-parchment p-2.5 shadow-lg"
      style={usesItems ? aboveBoard(putAt, 4) : besideClearing(putAt, 4)}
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
