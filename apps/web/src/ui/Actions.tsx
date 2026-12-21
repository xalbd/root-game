import type { Decision, Unavailable } from '@root/engine';
import { type ReactNode, useEffect, useRef } from 'react';
import { actionName, choiceLabel, describeOption, lookLabel, question } from '../lib/choiceText.ts';
import { type Choice, type Draft, type Gesture, isPlain, type Stage, stageOf } from '../lib/choose.ts';
import type { Names } from '../lib/names.ts';
import { LawRef } from './LawRef.tsx';
import { PlayerMark } from './PlayerMark.tsx';

interface Props {
  decision: Decision;
  draft: Draft;
  names: Names;
  disabled: boolean;
  onGesture: (g: Gesture) => void;
}

/** The current choice as a list of buttons. Everything the board offers can also be done from here. */
export function Actions({ decision, draft, names, disabled, onGesture }: Props) {
  const stage = stageOf(decision, draft);
  const heading = useRef<HTMLHeadingElement>(null);
  const stageKey = `${decision.id} ${stage.at} ${draft.steps.length}`;

  // The pressed button is gone after each step. Keyboard users would otherwise start again at the top of the page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the step changes
  useEffect(() => {
    if (draft.decisionId && document.activeElement === document.body) heading.current?.focus();
  }, [stageKey]);

  return (
    <div className="grid content-start gap-2.5">
      <h3 ref={heading} tabIndex={-1} className="text-base font-semibold outline-none">
        {title(stage, decision, names)}
      </h3>
      <fieldset disabled={disabled} className="grid gap-2.5">
        <legend className="sr-only">Your choices</legend>
        <StageBody stage={stage} decision={decision} names={names} onGesture={onGesture} />
        {stage.at !== 'start' && (
          <Row>
            {draft.steps.length > 1 && (
              <button type="button" className="btn" onClick={() => onGesture({ type: 'back' })}>
                Back
              </button>
            )}
            <button type="button" className="btn" onClick={() => onGesture({ type: 'cancel' })}>
              Cancel
            </button>
          </Row>
        )}
      </fieldset>
    </div>
  );
}

const Row = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap gap-2">{children}</div>;

function title(stage: Stage, decision: Decision, names: Names): string {
  switch (stage.at) {
    case 'start':
      return decision.prompt;
    case 'look':
      return stage.choices.length
        ? `${names.clearing(stage.clearing)}: what do you want to do?`
        : `${names.clearing(stage.clearing)}: nothing you can do here now`;
    case 'choose':
      return stage.choices[0] ? question(stage.facet, stage.choices[0].example) : '';
    case 'amount':
      return `${stage.option.label} how many?`;
    case 'confirm':
      return `${describeOption(stage.option, names)}?`;
    case 'unsupported':
      return "This choice can't be made here yet.";
  }
}

function StageBody({
  stage,
  decision,
  names,
  onGesture,
}: Omit<Props, 'draft' | 'disabled'> & { stage: Stage }) {
  const pick = ({ picks }: Choice) => onGesture({ type: 'pick', picks });
  switch (stage.at) {
    case 'start':
      return <ActionList decision={decision} names={names} onGesture={onGesture} />;
    case 'look':
    case 'choose':
      return (
        <Row>
          {stage.choices.map((c) => (
            <button key={JSON.stringify(c.picks)} type="button" className="btn" onClick={() => pick(c)}>
              {stage.at === 'choose' && stage.facet === 'target' && c.example.target !== undefined && (
                <PlayerMark faction={names.faction(c.example.target)} className="size-6" />
              )}
              {stage.at === 'look' ? lookLabel(c) : choiceLabel(stage.facet, c, names)}
            </button>
          ))}
        </Row>
      );
    case 'amount':
      return (
        <Row>
          <Stepper
            {...stage.param}
            value={stage.value}
            onChange={(value) => onGesture({ type: 'amount', value })}
          />
          <button type="button" className="btn btn-main" onClick={() => onGesture({ type: 'confirm' })}>
            {describeOption(stage.option, names, stage.value)}
          </button>
        </Row>
      );
    case 'confirm':
      return (
        <button type="button" className="btn btn-main w-fit" onClick={() => onGesture({ type: 'confirm' })}>
          {describeOption(stage.option, names)}
        </button>
      );
    case 'unsupported':
      return null;
  }
}

/** One button per action, always in the same order, with the actions that aren't possible and why. */
function ActionList({ decision, names, onGesture }: Pick<Props, 'decision' | 'names' | 'onGesture'>) {
  const { options, unavailable } = decision;
  const byAction = Map.groupBy(options, (o) => o.action);
  const actions = new Set([...byAction.keys(), ...unavailable.map((u) => u.action)]);
  // Ending the turn stays last, so that it never moves to where another button just was.
  const ordered = [...actions].sort((a, b) => rank(a) - rank(b));
  return (
    <>
      <Row>
        {ordered.map((action) => {
          const [first, ...others] = byAction.get(action) ?? [];
          if (!first) {
            return (
              <button key={action} type="button" className="btn" disabled>
                {actionName(action)}
              </button>
            );
          }
          // Pressing it does it at once, so the button has to say everything.
          const immediate = others.length === 0 && isPlain(first);
          return (
            <button
              key={action}
              type="button"
              className={`btn ${action === 'end' && byAction.size > 1 ? '' : 'btn-main'}`}
              onClick={() => onGesture({ type: 'pick', picks: { action } })}
            >
              {immediate ? describeOption(first, names) : first.label}
            </button>
          );
        })}
      </Row>
      <Reasons unavailable={unavailable} />
    </>
  );
}

const ORDER = ['move', 'battle', 'recruit', 'draw'];
/** Actions not listed come after these, in the engine's order. */
function rank(action: string): number {
  if (action === 'end') return ORDER.length + 1;
  return ORDER.includes(action) ? ORDER.indexOf(action) : ORDER.length;
}

export function Reasons({ unavailable }: { unavailable: Unavailable[] }) {
  // One reason often covers several actions, such as having none left this turn.
  const byReason = Map.groupBy(unavailable, (u) => `${u.lawRef} ${u.reason}`);
  return (
    <ul className="grid gap-0.5 text-sm text-muted">
      {[...byReason].map(([key, items]) => (
        <li key={key} className="flex flex-wrap items-center gap-x-2">
          <span>
            <strong className="font-semibold">{items.map((u) => actionName(u.action)).join(', ')}:</strong>{' '}
            {items[0]?.reason}
          </span>
          <LawRef rule={items[0]?.lawRef ?? ''} />
        </li>
      ))}
    </ul>
  );
}

function Stepper({
  min,
  max,
  value,
  onChange,
}: {
  min: number;
  max: number;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: already inside the fieldset of choices
    <div role="group" aria-label={`Amount, from ${min} to ${max}`} className="flex items-center gap-1">
      <button
        type="button"
        className="btn w-11"
        aria-label="Fewer"
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <output className="w-9 text-center text-xl font-bold tabular-nums">{value}</output>
      <button
        type="button"
        className="btn w-11"
        aria-label="More"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
      <button type="button" className="btn" disabled={value >= max} onClick={() => onChange(max)}>
        All {max}
      </button>
    </div>
  );
}
