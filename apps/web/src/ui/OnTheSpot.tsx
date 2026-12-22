import type { Decision, Option, PlayerView } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { cardOfThing, type Draft, type Gesture, type Stage, stageOf, type Warning } from '../lib/choose.ts';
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

/** What is still open after a click or after something was put down, such as whether to battle, right where it was. */
export function OnTheSpot({ decision, draft, view, names, warning, disabled, onGesture }: Props) {
  const { putAt, held } = useHeld();
  if (!putAt || held || !decision || draft.decisionId !== decision.id) return null;
  if (draft.steps.length === 0 && !draft.look) return null;
  const stage = stageOf(decision, draft);
  if (isAnsweredOnTheTable(stage, view)) return null;
  const faction = names.faction(decision.seat);
  return (
    <section
      aria-label="Your choice, here"
      data-asks=""
      data-on-the-spot=""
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

/** Whether the next click belongs on the map, a card or the board, where whatever will do is lit. */
function isAnsweredOnTheTable(stage: Stage, view: PlayerView): boolean {
  if (stage.at === 'start') return true;
  if (stage.at === 'look') return stage.choices.length === 0;
  if (stage.at !== 'choose') return false;
  const { facet, choices } = stage;
  const own = view.seats.find((s) => s.seat === view.you);
  const hasBoard = own !== undefined && factionUi(own.faction).Board !== undefined;
  return choices.every(({ picks }) => {
    const thing = picks[facet] ?? '';
    if (facet === 'from' || facet === 'to') return /^(clearing|forest):/.test(thing);
    if (facet !== 'subject' && facet !== 'card') return false;
    const card = cardOfThing(thing);
    return card ? view.hand.includes(card) : hasBoard && /^(piece|item):/.test(thing);
  });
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
