import { CAPTAINS, isCaptain, type KnavesSummary, type Option, type SeatView } from '@root/engine';
import { cardArt } from '../../lib/art.ts';
import { gesture } from '../../lib/store.ts';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { SmallChoice } from '../../ui/board/SmallChoice.tsx';
import { useAction } from '../../ui/board/useAsked.ts';
import { reads } from '../../ui/CardZoom.tsx';
import { WoodenIcon } from '../../ui/Wooden.tsx';
import { CAPTAIN_WORDS, captainCard } from './words.ts';

type Held = KnavesSummary['captains'][number];

/** The three of them, always in the same places. Below each is whether they can act. */
export function Captains({ seat }: { seat: SeatView }) {
  const { captains, acting } = seat.summary as KnavesSummary;
  const { options } = useAction('ready');
  return (
    <BoardPart aria-label="Captains" className="grid min-h-0 auto-rows-[minmax(0,1fr)] gap-1">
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
  const { short, text } = CAPTAIN_WORDS[captain];
  const isActing = state === 'Acts now';
  const label = `${name}, ${state.toLowerCase()}${at ? '' : ', not on the map'}. ${text}`;
  const card = (
    <img
      src={cardArt(captainCard(captain))}
      alt=""
      className={`h-full rounded shadow ${isSpent && !isActing ? 'opacity-45 grayscale' : ''}`}
    />
  );
  return (
    <div
      className={`flex min-h-0 min-w-0 items-center gap-1.5 rounded-md p-0.5 text-(--on-board) ${isActing ? 'ring-3 ring-white' : ''}`}
    >
      {option ? (
        <button
          type="button"
          aria-label={`${option.label}. ${text}`}
          {...reads(captainCard(captain))}
          className="board-piece board-piece-can h-full shrink-0"
          onClick={() => gesture({ type: 'pick', picks: { id: option.id } })}
        >
          {card}
        </button>
      ) : (
        <div role="img" aria-label={label} {...reads(captainCard(captain))} className="h-full shrink-0">
          {card}
        </div>
      )}
      <span aria-hidden="true" className="board-brief min-w-0 leading-3">
        <strong className="font-heading text-sm leading-4 font-normal">{name}</strong>{' '}
        <strong className="font-semibold whitespace-nowrap">{at || isSpent ? state : 'Off the map'}</strong>
        <br />
        {short}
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
        {options.map((option) => {
          const { id } = option;
          if (!isCaptain(id)) return null;
          const { name, items } = CAPTAINS[id];
          return (
            <SmallChoice
              top="49%"
              key={id}
              {...{ option, name, items }}
              card={captainCard(id)}
              {...CAPTAIN_WORDS[id]}
            />
          );
        })}
      </div>
    </BoardPart>
  );
}
