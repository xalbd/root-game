import {
  CAPTAINS,
  type Captain,
  isCaptain,
  type KnavesSummary,
  type Option,
  type SeatView,
} from '@root/engine';
import { cardArt } from '../../lib/art.ts';
import { ITEMS_IN_TEXT, itemName, join } from '../../lib/names.ts';
import { gesture } from '../../lib/store.ts';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { useAction } from '../../ui/board/useAsked.ts';
import { reads } from '../../ui/CardZoom.tsx';
import { ItemIcon } from '../../ui/icons.tsx';
import { WoodenIcon } from '../../ui/Wooden.tsx';
import { CAPTAIN_WORDS, captainCard } from './words.ts';

type Held = KnavesSummary['captains'][number];

/** The three of them, always in the same places. Below each is whether they can act. */
export function Captains({ seat }: { seat: SeatView }) {
  const { captains, acting } = seat.summary as KnavesSummary;
  const { options } = useAction('ready');
  return (
    <BoardPart aria-label="Captains" className="flex min-h-0 items-center justify-center gap-1.5">
      {captains.map((held) => (
        <CaptainCard
          key={held.captain}
          held={held}
          state={
            held.captain === acting ? 'Acts now' : held.isSpent ? 'Has acted' : acting ? 'Waiting' : 'Can act'
          }
          option={options.find((o) => o.id === `ready:${held.captain}`)}
        />
      ))}
    </BoardPart>
  );
}

function CaptainCard({
  held: { captain, isSpent, at },
  option,
  state,
}: {
  held: Held;
  /** To act with them this turn. */
  option: Option | undefined;
  state: 'Acts now' | 'Has acted' | 'Waiting' | 'Can act';
}) {
  const { name } = CAPTAINS[captain];
  const { text } = CAPTAIN_WORDS[captain];
  const isActing = state === 'Acts now';
  const label = `${name}, ${state.toLowerCase()}${at ? '' : ', not on the map'}. ${text}`;
  const card = (
    <img
      src={cardArt(captainCard(captain))}
      alt=""
      className={`aspect-538/733 w-full rounded-md shadow ${isSpent && !isActing ? 'opacity-45 grayscale' : ''} ${isActing ? 'ring-3 ring-white' : ''}`}
    />
  );
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      {option ? (
        <button
          type="button"
          aria-label={`${option.label}. ${text}`}
          {...reads(captainCard(captain))}
          className="board-piece board-piece-can"
          onClick={() => gesture({ type: 'pick', picks: { id: option.id } })}
        >
          {card}
        </button>
      ) : (
        <div role="img" aria-label={label} {...reads(captainCard(captain))}>
          {card}
        </div>
      )}
      <span
        aria-hidden="true"
        className={`mx-auto rounded-full px-1.5 text-[0.6875rem] leading-4 font-semibold whitespace-nowrap ${isActing ? 'bg-panel text-ink' : 'text-(--on-board)'}`}
      >
        {at || isSpent ? state : 'Off the map'}
      </span>
    </div>
  );
}

/** Before the first turn, in two rows. The print on the cards is too small to read here. */
export function CaptainChoice({ seat, options }: { seat: SeatView; options: Option[] }) {
  const { captains } = seat.summary as KnavesSummary;
  return (
    <BoardPart aria-label="Choose your Captains" className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 text-(--on-board)">
        <Heading part="captains" className="text-sm leading-5">
          Choose Captain {captains.length + 1} of 3
        </Heading>
        {captains.map(({ captain }) => (
          <span key={captain} className="flex items-center gap-0.5 text-xs font-semibold">
            <WoodenIcon faction={seat.faction} name={captain} className="size-5" />
            {CAPTAINS[captain].name}
          </span>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-6 gap-1">
        {options.map(({ id }) => isCaptain(id) && <Choice key={id} captain={id} />)}
      </div>
    </BoardPart>
  );
}

function Choice({ captain }: { captain: Captain }) {
  const { name, items } = CAPTAINS[captain];
  const { short, text } = CAPTAIN_WORDS[captain];
  return (
    <button
      type="button"
      aria-label={`${name}, with ${join(items.map((item) => ITEMS_IN_TEXT[item]))}. ${text}`}
      {...reads(captainCard(captain))}
      className="board-piece board-piece-can min-w-0 overflow-hidden bg-[#fffdf8] text-[#23201a]"
      onClick={() => gesture({ type: 'pick', picks: { id: captain } })}
    >
      <span className="flex h-full w-full">
        {/* The animal on the card. */}
        <span
          className="h-full w-11 shrink-0 bg-size-[210%] bg-[52%_38%]"
          style={{ backgroundImage: `url("${cardArt(captainCard(captain))}")` }}
        />
        <span className="min-w-0 flex-1 px-0.5 pt-0.5 text-center text-[0.6875rem] leading-3">
          <strong className="block font-heading text-sm leading-4 font-normal">{name}</strong>
          <span className="flex justify-center gap-0.5">
            {items.map((item) => (
              <span key={item} title={itemName(item)}>
                <ItemIcon item={item} className="size-5" />
              </span>
            ))}
          </span>
          {short}
        </span>
      </span>
    </button>
  );
}
