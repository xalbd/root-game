import { type Decision, findCard, type Option, type PlayerView } from '@root/engine';
import { describeOption, leftToChoose, thingName } from '../lib/choiceText.ts';
import {
  type Draft,
  type Gesture,
  isBesideThePoint,
  isWayOut,
  type Stage,
  stageOf,
  totalOf,
  type Warning,
} from '../lib/choose.ts';
import { firstTurnHint, setupHint } from '../lib/firstTurn.ts';
import type { Names } from '../lib/names.ts';
import { isAnsweredOnTheTable, isThingOnTable, offTable } from '../lib/onTable.ts';
import { isOnlyNextStep, promptOf } from '../lib/prompt.ts';
import { whereToClick, whereToClickNext, whereToClickThem } from '../lib/whereToClick.ts';
import { lastMistake } from '../lib/whyNot.ts';
import { Others, StageBody, title } from './Actions.tsx';
import { cardText } from './CardFace.tsx';
import { useIsAskedOnTheSpot } from './OnTheSpot.tsx';
import { Reasons } from './Reasons.tsx';

interface Props {
  decision: Decision;
  draft: Draft;
  view: PlayerView;
  names: Names;
  warning: Warning;
  disabled: boolean;
  onGesture: (g: Gesture) => void;
}

const isForced = (d: Decision) => d.options.every((o) => isWayOut(o.action) || o.causesTurmoil);
/** How to choose is no help to someone who can't. */
const howToBegin = (d: Decision, view: PlayerView) => (isForced(d) ? null : firstTurnHint(d, view));

/** What is asked, with buttons only for what has no place on the table: the answer is there, not here. */
export function Question(props: Props) {
  const { decision, draft, view, names, disabled, onGesture } = props;
  const stage = stageOf(decision, draft);
  const isBegun = draft.decisionId === decision.id && (draft.steps.length > 0 || draft.look !== null);
  const mistake = lastMistake(decision, draft);
  const isDeadEnd = isBesideThePoint(decision, draft);
  const hasNoChoice = isForced(decision);
  const hint = setupHint(decision, view) ?? howToBegin(decision, view);
  const listed = listedFor(decision, view);
  // A hint for the first turn has said it already.
  const where =
    isBegun || stage.at === 'spread' || (decision.kind === 'turn.action' && howToBegin(decision, view))
      ? null
      : listed.length === 0 && isOnlyNextStep(decision)
        ? `Click “${decision.options[0]?.label}” on your board.`
        : whereToClick(decision, view, names);
  // The bar along the top asks it in large print, where there is room for that.
  const next =
    isBegun && isAnsweredOnTheTable(stage, view)
      ? isDeadEnd
        ? whereToClick(decision, view, names)
        : whereToClickNext(stage, view)
      : null;
  const lead = where ?? next;
  const isAskedAbove = lead !== null || (!isBegun && hint !== null);
  const leadLine = lead && <p className="text-sm lg:text-base lg:leading-snug lg:font-semibold">{lead}</p>;
  const reasons = !isBegun && decision.kind !== 'turn.action' && (
    <Reasons unavailable={decision.unavailable} faction={names.faction(decision.seat)} />
  );
  return (
    <div className="grid content-start gap-2">
      <h3
        tabIndex={-1}
        className={`text-base leading-snug font-semibold outline-none ${isAskedAbove ? 'lg:sr-only' : ''}`}
      >
        {isBegun ? title(stage, names, names.faction(decision.seat)) : promptOf(decision)}
      </h3>
      {!hasNoChoice && leadLine}
      {mistake && (
        <p role="status" className="text-sm font-medium">
          {!isDeadEnd && `${thingName(mistake.thing, names)} can't be chosen now. `}
          {mistake.why && `${mistake.why.reason} (Law ${mistake.why.lawRef})`}
        </p>
      )}
      {isDeadEnd && <p className="text-sm">{promptOf(decision)}</p>}
      {(!isBegun || isDeadEnd) && <Effects decision={decision} />}
      {!isBegun && hint && <p className="text-sm">{hint}</p>}
      {/* With nothing to choose, why comes first. */}
      {hasNoChoice && reasons}
      {hasNoChoice && leadLine}
      <fieldset disabled={disabled} className="grid gap-2">
        <legend className="sr-only">Your choices</legend>
        {isBegun ? <Rest {...props} stage={stage} /> : <Start {...props} {...{ stage, listed }} />}
        {isBegun && (
          <button type="button" className="btn w-fit" onClick={() => onGesture({ type: 'cancel' })}>
            Cancel
          </button>
        )}
      </fieldset>
      {!hasNoChoice && reasons}
    </div>
  );
}

/** What the crafted cards say that this question is about. On the board there is only room for their names. */
function Effects({ decision: { kind, options } }: Pick<Props, 'decision'>) {
  if (kind !== 'battle.effect' && kind !== 'turn.effect') return null;
  const used = options.flatMap((o) => (o.action.startsWith('use:') ? [o.action.slice('use:'.length)] : []));
  return [...new Set(used)].map((id) => {
    const card = findCard(id);
    return (
      card && (
        <p key={id} className="text-sm">
          <strong className="font-semibold">{card.name}:</strong> {cardText(card)}
        </p>
      )
    );
  });
}

/** What has no place on the table. */
function listedFor(decision: Decision, view: PlayerView): Option[] {
  // On your turn, these are on your board, always in the same place.
  const waysOut = decision.kind === 'turn.action' ? [] : decision.options.filter((o) => isWayOut(o.action));
  return [...offTable(decision, view), ...waysOut];
}

/** Before anything is chosen. */
function Start({ stage, listed, ...props }: Props & { stage: Stage; listed: Option[] }) {
  const { names, onGesture } = props;
  if (stage.at === 'spread') return <Rest {...props} stage={stage} />;
  if (listed.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <Others options={listed} names={names} onGesture={onGesture} />
    </div>
  );
}

function Rest({ stage, ...props }: Props & { stage: Stage }) {
  const { decision, draft, view, names, warning, onGesture } = props;
  const isAskedThere = useIsAskedOnTheSpot(decision, draft, view);
  if (isAskedThere || isAnsweredOnTheTable(stage, view)) return null;
  if (stage.at !== 'spread' || !stage.spread.every((s) => isThingOnTable(s.thing, view)))
    return (
      <StageBody {...{ stage, decision, names, warning, onGesture }} faction={names.faction(decision.seat)} />
    );
  const { option, left, param, others } = stage;
  return (
    <>
      {warning(option) && <p className="text-sm">{warning(option)}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-main"
          disabled={left > 0}
          onClick={() => onGesture({ type: 'confirm' })}
        >
          {describeOption(option, names)}
        </button>
        <Others options={others} names={names} onGesture={onGesture} />
        <p aria-live="polite" className="text-sm">
          {leftToChoose(left, totalOf(param))}
        </p>
      </div>
      {left > 0 && (
        <p className="text-sm text-muted">{whereToClickThem(stage.spread, view, totalOf(param))}</p>
      )}
    </>
  );
}
