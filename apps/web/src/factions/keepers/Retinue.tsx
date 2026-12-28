import { type CardId, type KeepersSummary, RETINUE_LIMIT, type SeatView, type Slot } from '@root/engine';
import { cardThing, thingOf } from '../../lib/choose.ts';
import { suitName } from '../../lib/names.ts';
import { gesture } from '../../lib/store.ts';
import { BoardAction } from '../../ui/board/BoardAction.tsx';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { PartText } from '../../ui/board/PartText.tsx';
import { ScrollList } from '../../ui/board/ScrollList.tsx';
import { TuckedCard, TuckedSuit } from '../../ui/board/TuckedCard.tsx';
import { useAsked } from '../../ui/board/useAsked.ts';
import { useDrop, useGrab } from '../../ui/useDrag.ts';
import { explains } from './explains.ts';
import { type Helper, helpersIn } from './retinue.ts';
import { SLOT_IDS, SLOTS } from './words.ts';

/** With more, their edges would be too low to click. */
const ROOM_FOR_NAMES = 3;
/** What the column does, as the engine calls it. */
const ACTIONS: Record<Slot, { action: string; name: string }[]> = {
  move: [{ action: 'move', name: 'Move' }],
  delve: [
    { action: 'battle', name: 'Battle' },
    { action: 'delve', name: 'Delve' },
  ],
  recover: [
    { action: 'move', name: 'Move' },
    { action: 'recover', name: 'Recover' },
  ],
};

interface Props {
  seat: SeatView;
  onCard: (card: CardId) => void;
}

/** Cards are tucked in, and act from left to right. The column whose turn it is is lit. */
export function Retinue({ seat, onCard }: Props) {
  const { day } = seat.summary as KeepersSummary;
  const size = SLOT_IDS.reduce((n, slot) => n + helpersIn(seat, slot).length, 0);
  return (
    <BoardPart aria-label="Retinue" className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 px-1 text-[var(--on-board)]">
        <Heading part="retinue" className="text-sm leading-5">
          <span className="text-[0.6875rem]">2nd</span> Retinue
        </Heading>
        <PartText part="retinue" className="flex-1" />
        <span className="text-xs font-semibold whitespace-nowrap">
          {size} of {RETINUE_LIMIT} cards
        </span>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-3 gap-1.5">
        {SLOT_IDS.map((slot) => (
          <Column key={slot} {...{ seat, slot, onCard }} isNow={day?.slot === slot} />
        ))}
      </div>
      <p aria-hidden="true" className="board-brief mt-1 rounded-sm bg-parchment px-1.5 py-0.5">
        <b>Delve:</b> {explains.delve?.brief}
      </p>
    </BoardPart>
  );
}

function Column({ seat, slot, isNow, onCard }: Props & { slot: Slot; isNow: boolean }) {
  const place = thingOf({ at: 'pile', seat: seat.seat, pile: slot });
  const drop = useDrop(place);
  const { decision } = useAsked();
  const isGathering = decision?.options.some((o) => o.to && thingOf(o.to) === place);
  const helpers = helpersIn(seat, slot);
  const hasNames = helpers.length <= ROOM_FOR_NAMES;
  return (
    <div
      {...drop}
      aria-current={isNow ? 'step' : undefined}
      className={`board-box tight-actions flex min-h-0 min-w-0 flex-col p-1 ${isNow ? 'board-now' : ''}`}
    >
      {isGathering ? (
        <BoardAction action={slot} place={place} isBrief>
          <span className="flex-1 text-center">{SLOTS[slot].name}</span>
        </BoardAction>
      ) : (
        <span className="-mx-0.5 flex">
          {ACTIONS[slot].map(({ action, name }) =>
            isNow ? (
              <BoardAction key={action} action={action} isBrief className="flex-auto">
                {name}
              </BoardAction>
            ) : (
              <span key={action} aria-disabled="true" className="board-action flex-auto">
                {name}
              </span>
            ),
          )}
        </span>
      )}
      <ScrollList
        aria-label={`${SLOTS[slot].name} column`}
        className={`mt-1 flex-1 ${hasNames ? 'flex flex-col' : 'relative flex flex-wrap content-start gap-0.5'}`}
      >
        {helpers.map((helper, i) => (
          <li key={helper.card ?? i} className={hasNames ? 'h-6.5 min-h-4.5 min-w-0 shrink' : ''}>
            <Tucked {...{ helper, place, hasNames, onCard }} isTight={helpers.length === ROOM_FOR_NAMES} />
          </li>
        ))}
      </ScrollList>
    </div>
  );
}

/** In the Evening it can be picked up, to shift it to another column (Law 15.6.2). */
function Tucked({
  helper: { card, name, suit, done },
  place,
  hasNames,
  isTight,
  onCard,
}: {
  helper: Helper;
  place: string;
  hasNames: boolean;
  isTight: boolean;
  onCard: Props['onCard'];
}) {
  const { decision, draft } = useAsked();
  const thing = card ? cardThing(card) : '';
  const grab = useGrab(thing, place);
  const canShift = decision?.options.some(
    (o) =>
      o.action === 'shiftRetinue' &&
      o.from &&
      thingOf(o.from) === place &&
      (o.subject ? thingOf(o.subject) : '') === thing,
  );
  const isOn = draft.steps.some((s) => s.subject === thing && s.from === place);
  const onClick = canShift
    ? () => {
        gesture({ type: 'cancel' });
        if (!isOn) gesture({ type: 'pick', picks: { action: 'shiftRetinue', subject: thing, from: place } });
      }
    : card
      ? () => onCard(card)
      : undefined;
  return (
    <TuckedCard
      {...{ card, hasNames, isOn, can: canShift ?? false, onClick, grab }}
      isTight={isTight}
      picture={card ?? 'faithful-retainer'}
      name={card ? name : 'Retainer'}
      words={`${name}${card ? `, ${suitName(suit)}` : ', works in any clearing'}${done ? ', has acted' : ''}`}
      suit={{ node: <TuckedSuit {...{ suit, done }} className="size-4.5" />, done }}
    />
  );
}
