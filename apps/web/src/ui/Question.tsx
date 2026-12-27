import { type Decision, findCard, type Option, type PlayerView } from '@root/engine';
import { onTheirBoard } from '../factions/index.ts';
import { briefOf } from '../hirelings/brief.ts';
import { describeOption, possibleNow } from '../lib/choiceText.ts';
import {
  askedAt,
  type Draft,
  type Gesture,
  howMany,
  isBesideThePoint,
  isEnough,
  isWayOut,
  progress,
  type Stage,
  stageOf,
  totalOf,
  type Warning,
} from '../lib/choose.ts';
import { useHeld } from '../lib/drag.ts';
import { firstTurnHint, setupHint } from '../lib/firstTurn.ts';
import type { Names } from '../lib/names.ts';
import { isAnsweredOnTheTable, isThingOnTable, offTable } from '../lib/onTable.ts';
import { askedAs, isOnlyNextStep, promptOf } from '../lib/prompt.ts';
import { clickOnBoard, whereToClick, whereToClickNext, whereToClickThem } from '../lib/whereToClick.ts';
import { Others, StageBody, title } from './Actions.tsx';
import { cardText } from './CardFace.tsx';
import { Mistake } from './Mistake.tsx';
import { useIsAskedOnTheSpot } from './OnTheSpot.tsx';
import { Reasons } from './Reasons.tsx';
import { useWhereTo } from './useDrag.ts';
import { WithPlaces } from './WithPlaces.tsx';
import { WoodenIcon } from './Wooden.tsx';

interface Props {
  decision: Decision;
  draft: Draft;
  view: PlayerView;
  names: Names;
  warning: Warning;
  /** What a choice in this question means, if its name doesn't say so. */
  meaning: string | null;
  disabled: boolean;
  onGesture: (g: Gesture) => void;
}

/** On your turn, or at another step where the click on the table could mean one thing or another. */
const doesSeveralThings = ({ kind, options }: Decision) =>
  kind === 'turn.action' || new Set(options.map((o) => o.action).filter((x) => !isWayOut(x))).size > 1;
const isForced = (d: Decision) => d.options.every((o) => isWayOut(o.action) || o.causesTurmoil);
/** How to choose is no help to someone who can't. */
const howToBegin = (d: Decision, view: PlayerView) => (isForced(d) ? null : firstTurnHint(d, view));

/** What is asked, with buttons only for what has no place on the table: the answer is there, not here. */
export function Question(props: Props) {
  const { decision, draft, view, names, meaning, disabled, onGesture } = props;
  const whereTo = useWhereTo();
  const isPutDown = useHeld(({ held }) => held?.isDown ?? false);
  const stage = askedAt(stageOf(decision, draft));
  const isBegun = draft.decisionId === decision.id && (draft.steps.length > 0 || draft.look !== null);
  const isDeadEnd = isBesideThePoint(decision, draft);
  const hasNoChoice = isForced(decision);
  const hint = setupHint(decision, view) ?? howToBegin(decision, view);
  const listed = listedFor(decision, view);
  const where =
    isBegun || stage.at === 'spread'
      ? null
      : listed.length === 0 && isOnlyNextStep(decision)
        ? clickOnBoard(decision.options[0]?.label ?? '')
        : whereToClick(decision, view, names);
  // The bar along the top asks it in large print, where there is room for that.
  const next =
    isBegun && isAnsweredOnTheTable(stage, view)
      ? isDeadEnd
        ? whereToClick(decision, view, names)
        : whereToClickNext(stage, view, names)
      : null;
  const them =
    stage.at === 'spread' && stage.spread.every((s) => isThingOnTable(s.thing, view))
      ? whereToClickThem(decision, stage.spread, view, names, howMany(stage.param))
      : null;
  const lead = where ?? next ?? them;
  const isAskedAbove = lead !== null || (!isBegun && hint !== null);
  const leadLine = lead && (
    <p className="text-sm lg:text-base lg:leading-snug lg:font-semibold">
      <WithPlaces text={lead} />
    </p>
  );
  const reasons = !isBegun && decision.kind !== 'turn.action' && (
    <Reasons unavailable={decision.unavailable} faction={names.faction(decision.seat)} />
  );
  // The violet edges show where, and this says what they are for. The line above may name the only one.
  const possible =
    !isBegun &&
    doesSeveralThings(decision) &&
    decision.options.some((o) => !listed.includes(o)) &&
    !isOnTheirBoard(decision) &&
    !lead?.includes('“') &&
    !lead?.startsWith('To ')
      ? possibleNow(decision, askedAs(decision, names))
      : [];
  const help = !isBegun && hint && (
    <p className="text-sm">
      <WithPlaces text={hint} />
    </p>
  );
  const about = !isBegun && meaning && (
    <p className="text-sm">
      <WithPlaces text={meaning} />
    </p>
  );
  const cancel = isBegun && (
    <button type="button" className="btn w-fit" onClick={() => onGesture({ type: 'cancel' })}>
      Cancel
    </button>
  );
  if (isPutDown)
    return (
      <div className="grid content-start gap-2">
        <h3 tabIndex={-1} className="text-base leading-snug font-semibold outline-none">
          {whereTo}
        </h3>
        <p className="text-sm">To take them back, click beside the map or press Escape.</p>
        {cancel}
      </div>
    );
  return (
    <div className="grid content-start gap-2">
      <h3
        tabIndex={-1}
        data-asked-above=""
        className={`text-base leading-snug font-semibold outline-none ${isAskedAbove ? 'lg:sr-only' : ''}`}
      >
        <WithPlaces
          text={isBegun ? title(stage, names, askedAs(decision, names)) : promptOf(decision, names)}
        />
      </h3>
      {!hasNoChoice && leadLine}
      {possible.length > 0 && (
        <p data-possible="" className="text-sm lg:[@media(height<45rem)]:hidden">
          <span className="text-muted">Possible now:</span> <WithPlaces text={possible.join(', ')} />
        </p>
      )}
      <Mistake {...{ decision, draft, names }} isElsewhere={isDeadEnd} />
      {isDeadEnd && (
        <p className="text-sm">
          <WithPlaces text={promptOf(decision, names)} />
        </p>
      )}
      {(!isBegun || isDeadEnd) && <Effects decision={decision} />}
      {!isBegun && <ItemEffects decision={decision} />}
      {!isBegun && <OnTheirBoard decision={decision} />}
      {!isBegun && <ForHire {...{ decision, names }} />}
      {them === null && help}
      {/* With nothing to choose, why comes first. */}
      {hasNoChoice && reasons}
      {them === null && about}
      {hasNoChoice && leadLine}
      <fieldset disabled={disabled} className="grid gap-2">
        <legend className="sr-only">Your choices</legend>
        {isBegun ? <Rest {...props} stage={stage} /> : <Start {...props} {...{ stage, listed }} />}
        {cancel}
      </fieldset>
      {/* Below the button that everything on the table leads to, which may never be out of sight. */}
      {them !== null && help}
      {them !== null && about}
      {!hasNoChoice && reasons}
    </div>
  );
}

const isOnTheirBoard = ({ options }: Decision) =>
  options.every((o) => isWayOut(o.action) || onTheirBoard(o.action));

/** What the things on somebody else's board are good for, which a buyer may not know by heart. */
function OnTheirBoard({ decision }: Pick<Props, 'decision'>) {
  if (!isOnTheirBoard(decision)) return null;
  return [...Map.groupBy(decision.options, (o) => o.action)].map(([action, [option]]) => {
    const { name, text } = onTheirBoard(action) ?? {};
    return (
      text && (
        <p key={action} className="text-sm leading-snug">
          <strong className="font-semibold">
            {name}
            {option?.note && ` (${option.note})`}:
          </strong>{' '}
          {text}
        </p>
      )
    );
  });
}

/** What each hireling is good for. Beside the map there is only room for their names, and their cards take long to read. */
const ForHire = ({ decision: { options }, names }: Pick<Props, 'decision' | 'names'>) =>
  options.map(({ id, hireling }) => {
    const brief = hireling !== undefined && briefOf(names.faction(hireling));
    return (
      brief && (
        <p key={id} className="flex items-start gap-1.5 text-sm leading-snug">
          <WoodenIcon faction={names.faction(hireling)} className="size-5" />
          <span>
            <strong className="font-semibold">{names.seat(hireling)}:</strong> {brief}
          </span>
        </p>
      )
    );
  });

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

/** What an item does in a battle, such as "Swift Strike: deal an extra hit". On the board only the item is lit. */
const ItemEffects = ({ decision: { kind, options } }: Pick<Props, 'decision'>) =>
  kind === 'battle.effect' &&
  options
    .filter((o) => o.costs?.some((c) => c.subject.type === 'item'))
    .map((o) => {
      const [name, text] = o.label.split(': ');
      return (
        <p key={o.id} className="text-sm">
          <strong className="font-semibold">{name}:</strong> {text}
        </p>
      );
    });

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
      <StageBody {...{ stage, decision, names, warning, onGesture }} faction={askedAs(decision, names)} />
    );
  const { option, left, param, others } = stage;
  return (
    <>
      {warning(option) && <p className="text-sm">{warning(option)}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-main"
          disabled={!isEnough(stage)}
          onClick={() => onGesture({ type: 'confirm' })}
        >
          <span>
            <WithPlaces text={describeOption(option, names)} />
          </span>
        </button>
        <Others options={others} names={names} isAside={isEnough(stage)} onGesture={onGesture} />
        {/* Until one is chosen, the line above says how many. */}
        <p aria-live="polite" className={left === totalOf(param) ? 'sr-only' : 'text-sm'}>
          {progress(stage)}
        </p>
      </div>
    </>
  );
}
