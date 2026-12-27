import { type Decision, findCard, findQuest, getCard, type Option, type Subject } from '@root/engine';
import type { ReactNode } from 'react';
import { factionUi } from '../factions/index.ts';
import {
  actionName,
  choiceLabel,
  describeOption,
  groupName,
  inOrder,
  lookLabel,
  needsQuestion,
  question,
  spreadLabel,
  startName,
  startOf,
  thingName,
} from '../lib/choiceText.ts';
import {
  type Choice,
  type CountParam,
  canPress,
  cardOfThing,
  type Draft,
  emptyDraft,
  type Gesture,
  howMany,
  isBesideThePoint,
  isEnough,
  isImmediate,
  isWayOut,
  marksFor,
  progress,
  type Stage,
  stageOf,
  totalOf,
  type Warning,
} from '../lib/choose.ts';
import { rangeOf, rangeText } from '../lib/forecast.ts';
import type { Names } from '../lib/names.ts';
import { askedAs, promptOf } from '../lib/prompt.ts';
import { ruleChanges } from '../lib/ruleChange.ts';
import { gain, worthOfEach } from '../lib/worth.ts';
import { cardText, craftText } from './CardFace.tsx';
import { Forecast, ForecastNotes } from './Forecast.tsx';
import { ItemIcon, SuitIcon } from './icons.tsx';
import { Mistake } from './Mistake.tsx';
import { PieceIcon } from './PieceIcon.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { Reasons } from './Reasons.tsx';
import { useWhereTo } from './useDrag.ts';
import { namesPlace, WithPlaces } from './WithPlaces.tsx';

interface Props {
  decision: Decision;
  draft: Draft;
  names: Names;
  warning: Warning;
  /** What a choice in this question means, if its name doesn't say so. */
  meaning: string | null;
  disabled: boolean;
  /** Beside the title. */
  undo?: ReactNode;
  /** Under the title, where the button beside it leaves room. */
  news?: ReactNode;
  /** Places on the map are chosen there. */
  isBrief?: boolean;
  onGesture: (g: Gesture) => void;
}
type Body = Omit<Props, 'meaning' | 'disabled' | 'draft' | 'undo' | 'news'> & { faction: string };

/** The current choice as a list of buttons. Everything the board and the hand offer can also be done from here. */
export function Actions({
  decision,
  draft,
  names,
  warning,
  meaning,
  disabled,
  undo,
  news,
  isBrief = false,
  onGesture,
}: Props) {
  // What is no use leaves the list as it was.
  const isDeadEnd = isBesideThePoint(decision, draft);
  const stage = stageOf(decision, isDeadEnd ? emptyDraft : draft);
  const faction = askedAs(decision, names);
  const isAsking = isDeadEnd || (draft.steps.length === 0 && draft.look === null);
  const whereTo = useWhereTo();
  const started = draft.decisionId === decision.id && !isAsking;
  const wayBack = started && (
    <>
      {draft.steps.length > 1 && (
        <button type="button" className="btn" onClick={() => onGesture({ type: 'back' })}>
          Back
        </button>
      )}
      <button type="button" className="btn" onClick={() => onGesture({ type: 'cancel' })}>
        Cancel
      </button>
    </>
  );
  const body = { decision, names, warning, faction, isBrief, onGesture };
  return (
    <div data-asked="" className="grid content-start gap-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 tabIndex={-1} className="text-base leading-snug font-semibold outline-none">
            <WithPlaces
              text={
                (isBrief ? whereTo?.replaceAll('Click', 'Tap') : whereTo) ??
                (isAsking ? promptOf(decision, names) : title(stage, names, faction))
              }
            />
          </h3>
          {news}
        </div>
        {isBrief && wayBack ? (
          <fieldset disabled={disabled} className="flex shrink-0 gap-2">
            {wayBack}
          </fieldset>
        ) : (
          undo
        )}
      </div>
      <Mistake {...{ decision, draft, names }} />
      {/* "You have no actions left": then what the cards or places below are for isn't said yet. */}
      {isAsking &&
        stage.at === 'choose' &&
        whereTo === null &&
        needsQuestion(decision, stage.example, faction) && (
          <p className="text-sm font-semibold">
            <WithPlaces text={title(stage, names, faction)} />
          </p>
        )}
      {isAsking && meaning && <p className="text-sm">{meaning}</p>}
      <fieldset disabled={disabled} className="grid gap-2">
        <legend className="sr-only">Your choices</legend>
        {isBrief && stage.at === 'choose' && isAboutPlaces(stage) ? (
          <>
            {whereTo === null && <p className="text-sm">{WHERE_TO_TAP}</p>}
            {stage.others.length > 0 && (
              <Row>
                <Others options={stage.others} names={names} onGesture={onGesture} />
              </Row>
            )}
          </>
        ) : (
          <>
            {isBrief && stage.at === 'look' && marksFor(decision, draft).legal.size > 0 && (
              <p className="text-sm">{WHERE_TO_TAP}</p>
            )}
            <StageBody stage={stage} {...body} />
          </>
        )}
        {!isBrief && wayBack && <Row>{wayBack}</Row>}
      </fieldset>
    </div>
  );
}

const WHERE_TO_TAP = 'Tap a place with a violet edge on the map.';
const isAboutPlaces = ({ facet, choices }: Extract<Stage, { at: 'choose' }>) =>
  (facet === 'from' || facet === 'to') &&
  choices.every((c) => /^(clearing|forest):/.test(c.picks[facet] ?? ''));

const Row = ({ children }: { children: ReactNode }) => (
  <div className="relative -m-1 fades flex flex-wrap gap-2 p-1 lg:max-h-72 lg:overflow-y-auto">
    {children}
  </div>
);

export function title(stage: Stage, names: Names, faction: string): string {
  switch (stage.at) {
    case 'start':
      return '';
    case 'look': {
      const [only, another] = stage.choices.flatMap((c) => c.options);
      if (only && !another) return `${describeOption(only, names).replace(/!$/, '')}?`;
      const thing = thingName(stage.thing, names);
      return stage.choices.length ? `${thing}: what do you want to do?` : `${thing} can't be chosen now`;
    }
    case 'choose': {
      const same = stage.choices.flatMap((c) => c.options);
      return question(stage.facet, stage.known, stage.choices, groupName(same, faction), names);
    }
    case 'amount':
      return `${describeOption(stage.option, names)}: how many?`;
    case 'spread': {
      const total = totalOf(stage.param);
      const what =
        factionUi(faction).spreads?.[stage.option.action]?.(total) ?? `choose ${howMany(stage.param)}`;
      return `${describeOption(stage.option, names)}: ${what}`;
    }
    case 'confirm':
      // "Play Ambush!"
      return `${describeOption(stage.option, names).replace(/!$/, '')}?`;
  }
}

export function StageBody({ stage, ...body }: Body & { stage: Stage }) {
  const { names, faction, warning, onGesture } = body;
  switch (stage.at) {
    case 'start':
      return <ActionList {...body} />;
    case 'look': {
      const card = findCard(cardOfThing(stage.thing) ?? '');
      const canCraft = stage.choices.some((c) => c.options[0].action === 'craft');
      return (
        <>
          {card && <p className="text-sm">{canCraft ? craftText(card, faction) : cardText(card)}</p>}
          <Row>
            {inOrder(stage.choices, faction, (c) => c.options[0].action).map((c) => (
              <ChoiceButton key={JSON.stringify(c.picks)} choice={c} onGesture={onGesture}>
                <Label text={lookLabel(c, names, faction)} />
              </ChoiceButton>
            ))}
          </Row>
        </>
      );
    }
    case 'choose':
      return (
        <>
          <Row>
            {stage.choices.map((c, i) => (
              <ChoiceButton key={JSON.stringify(c.picks)} choice={c} onGesture={onGesture}>
                <ChoiceIcon choice={c} facet={stage.facet} names={names} />
                <Label
                  text={choiceLabel(stage.facet, c, names, faction, startOf(stage.facet, stage.choices))}
                />
                {stage.facet === 'target' && <Danger option={c.options[0]} />}
                <Worth text={worthOfEach(stage.choices.map((x) => x.options))[i]} />
              </ChoiceButton>
            ))}
            <Others options={stage.others} names={names} onGesture={onGesture} />
          </Row>
          {body.decision.unavailable.length > 0 && stage.others.length > 0 && (
            <Reasons unavailable={body.decision.unavailable} faction={faction} />
          )}
        </>
      );
    case 'amount':
      return (
        <>
          {ruleChanges(stage.option, body.decision.seat, names).map((text) => (
            <p key={text} className="text-sm">
              <WithPlaces text={text} />
            </p>
          ))}
          <Amounts option={stage.option} param={stage.param} names={names} onGesture={onGesture} />
        </>
      );
    case 'spread':
      return <SpreadChoice {...{ stage, names, warning, onGesture }} />;
    case 'confirm':
      return (
        <>
          <Crafting option={stage.option} faction={faction} />
          <Forecast option={stage.option} you={body.decision.seat} names={names} />
          {warning(stage.option) && <p className="text-sm">{warning(stage.option)}</p>}
          {gain(stage.option) && <p className="text-sm font-semibold">{gain(stage.option)}</p>}
          <button type="button" className="btn btn-main w-fit" onClick={() => onGesture({ type: 'confirm' })}>
            <Label text={describeOption(stage.option, names, stage.amount ?? undefined)} />
          </button>
          <ForecastNotes option={stage.option} you={body.decision.seat} names={names} />
        </>
      );
  }
}

/** The last moment to see what a card is good for. */
function Crafting({ option: { action, subject }, faction }: { option: Option; faction: string }) {
  const card = action === 'craft' && subject?.type === 'card' && findCard(subject.card);
  return card ? <p className="text-sm">{craftText(card, faction)}</p> : null;
}

type Send = Pick<Props, 'onGesture'>;
const ChoiceButton = ({
  choice,
  children,
  onGesture,
}: Send & {
  choice: Choice;
  children: ReactNode;
}) => (
  <button type="button" className="btn" onClick={() => onGesture({ type: 'pick', picks: choice.picks })}>
    {children}
  </button>
);

/** In one piece, because a button sets its parts apart. */
const Label = ({ text }: { text: string }) => (
  <span>
    <WithPlaces text={text} />
  </span>
);

/** Ways out, such as declining. `isAside` when another button is what the player most likely wants. */
export const Others = ({
  options,
  names,
  isAside = false,
  onGesture,
}: Send & { options: Option[]; names: Names; isAside?: boolean }) =>
  options.map((o, i) => (
    <button
      key={o.id}
      type="button"
      className={`btn ${isAside || o.causesTurmoil || o.action === 'back' ? '' : 'btn-main'}`}
      onClick={() => onGesture({ type: 'pick', picks: { id: o.id } })}
    >
      <Label text={describeOption(o, names)} />
      <Worth text={worthOfEach(options.map((x) => [x]))[i]} />
    </button>
  ));

const Worth = ({ text }: { text: string | null | undefined }) =>
  text ? <span className="text-xs font-normal"> {text}</span> : null;

/** What an enemy may do to whoever attacks them. */
const Danger = ({ option: { battle } }: { option: Option }) =>
  battle ? (
    <span className="text-xs font-normal"> deals {rangeText(rangeOf(battle, 'defender'))}</span>
  ) : null;

function ChoiceIcon({ choice: { options }, facet, names }: { choice: Choice; facet: string; names: Names }) {
  const [{ subject, target, card }] = options;
  if (facet === 'target' && target !== undefined) {
    return <PlayerMark faction={names.faction(target)} className="size-6" />;
  }
  if (facet === 'card' && card) return <CardSuitIcon card={card} />;
  return facet === 'subject' && subject ? <SubjectIcon subject={subject} names={names} /> : null;
}
function SubjectIcon({ subject, names }: { subject: Subject; names: Names }) {
  switch (subject.type) {
    case 'card':
      return <CardSuitIcon card={subject.card} />;
    case 'item':
      return <ItemIcon item={subject.item} className="size-6" />;
    case 'piece':
      return subject.kind === 'building' || subject.kind === 'token' ? (
        <PieceIcon
          faction={names.faction(subject.seat)}
          kind={subject.kind}
          name={subject.name}
          showsValue={false}
        />
      ) : null;
    default:
      return null;
  }
}
const CardSuitIcon = ({ card }: { card: string }) => {
  const suit = (findCard(card) ?? findQuest(card))?.suit;
  return suit ? <SuitIcon suit={suit} /> : null;
};

/** One button for every number, since there are never more than the warriors in one clearing. */
function Amounts({
  option,
  param: { min, max },
  names,
  onGesture,
}: Send & {
  option: Option;
  param: CountParam;
  names: Names;
}) {
  const values = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <Row>
      {values.map((n) => (
        <button
          key={n}
          type="button"
          className="btn min-w-12 text-base font-semibold"
          aria-label={describeOption(option, names, n)}
          onClick={() => onGesture({ type: 'amount', value: n })}
        >
          {n === max && max > 1 ? `All ${n}` : n}
        </button>
      ))}
    </Row>
  );
}

/** Whether an item is face down decides if you can spare it, so that isn't cut off but goes below its name. */
function TwoLines({ label }: { label: string }) {
  const [, name = label, note] = (!namesPlace(label) && label.match(/^(.*?) \((.*)\)$/)) || [];
  return (
    <span className="text-left leading-tight">
      <WithPlaces text={name} />
      {note && <span className="block text-xs">{note}</span>}
    </span>
  );
}

function SpreadChoice({
  stage,
  names,
  warning,
  onGesture,
}: Pick<Props, 'names' | 'warning' | 'onGesture'> & {
  stage: Extract<Stage, { at: 'spread' }>;
}) {
  const { option, spread, left, others } = stage;
  const add = (key: string, by: 1 | -1) => onGesture({ type: 'add', key, by });
  // A long list, such as a hand of cards, goes in two columns, so that little of it is out of sight.
  const isLong = spread.length > 4 && spread.every((s) => s.max === 1);
  return (
    <>
      {warning(option) && <p className="text-sm">{warning(option)}</p>}
      <div
        className={`relative -m-1 gap-2 overflow-y-auto p-1 ${isLong ? 'grid grid-cols-2 max-lg:max-h-52' : 'flex max-h-44 flex-wrap'}`}
      >
        {spread.map((s) => {
          const label = spreadLabel(s, names);
          const card = cardOfThing(s.thing);
          const subject: Subject | null = s.subject ?? (card ? { type: 'card', card } : null);
          const icon = subject && <SubjectIcon subject={subject} names={names} />;
          if (s.max === 1) {
            return (
              <button
                key={s.key}
                type="button"
                title={isLong ? label : undefined}
                aria-label={label}
                className={`btn ${s.value ? 'btn-main' : ''} ${isLong ? 'justify-start' : ''}`}
                aria-pressed={s.value === 1}
                disabled={!canPress(stage, s)}
                onClick={() => add(s.key, s.value ? -1 : 1)}
              >
                {icon}
                {card ? (
                  <span className="text-left leading-tight">{getCard(card).name}</span>
                ) : (
                  <TwoLines label={label} />
                )}
              </button>
            );
          }
          return (
            // biome-ignore lint/a11y/useSemanticElements: already inside the fieldset of choices
            <div
              key={s.key}
              role="group"
              aria-label={label}
              className="flex items-center gap-1 rounded-md border border-line py-0.5 pr-0.5 pl-2.5 text-sm"
            >
              {icon}
              <span className="mr-1">
                <WithPlaces text={label} />
              </span>
              <button
                type="button"
                className="btn w-9 px-0"
                aria-label={`Fewer: ${label}`}
                disabled={s.value === 0}
                onClick={() => add(s.key, -1)}
              >
                −
              </button>
              <output className="w-12 text-center font-semibold tabular-nums">
                {s.value} of {s.max}
              </output>
              <button
                type="button"
                className="btn w-9 px-0"
                aria-label={`More: ${label}`}
                disabled={left === 0 || s.value === s.max}
                onClick={() => add(s.key, 1)}
              >
                +
              </button>
            </div>
          );
        })}
      </div>
      {/* Stays in sight below a long list. */}
      <div className="sticky -bottom-2 -mt-1 -mb-2 flex flex-wrap gap-2 bg-parchment pt-1 pb-2">
        <button
          type="button"
          className="btn btn-main"
          disabled={!isEnough(stage)}
          onClick={() => onGesture({ type: 'confirm' })}
        >
          <Label text={describeOption(option, names)} />
        </button>
        <Others options={others} names={names} isAside={isEnough(stage)} onGesture={onGesture} />
        <p aria-live="polite" className="self-center text-sm">
          {progress(stage)}
        </p>
      </div>
    </>
  );
}

/** One button per action, always in the same order, with the actions that aren't possible and why. */
function ActionList({ decision, names, faction, warning, isBrief, onGesture }: Body) {
  const { options, unavailable } = decision;
  const byAction = Map.groupBy(options, (o) => o.action);
  const actions = new Set([...byAction.keys(), ...unavailable.map((u) => u.action)]);
  return (
    <>
      <Row>
        {inOrder([...actions], faction, (action) => action).map((action) => {
          const group = byAction.get(action) ?? [];
          const [first] = group;
          if (!first) {
            // The reasons below name them too.
            return isBrief ? null : (
              <button key={action} type="button" className="btn" disabled>
                {actionName(action, faction)}
              </button>
            );
          }
          // Pressing it does it at once, so the button has to say everything.
          const isAboutOne = group.length === 1 && first.target !== undefined;
          const says = isAboutOne || (group.length === 1 && isImmediate(first, warning));
          return (
            <button
              key={action}
              type="button"
              className={`btn ${isWayOut(action) && byAction.size > 1 ? '' : 'btn-main'}`}
              onClick={() => onGesture({ type: 'pick', picks: { action } })}
            >
              <Label text={says ? describeOption(first, names) : startName(group, faction)} />
            </button>
          );
        })}
      </Row>
      <Reasons unavailable={unavailable} faction={faction} />
    </>
  );
}
