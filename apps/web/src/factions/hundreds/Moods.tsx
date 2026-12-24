import { type HundredsSummary, MOODS, type Mood, type Option, type SeatView } from '@root/engine';
import { cardArt } from '../../lib/art.ts';
import { gesture } from '../../lib/store.ts';
import { BoardPart } from '../../ui/board/BoardPart.tsx';
import { Heading } from '../../ui/board/Heading.tsx';
import { reads } from '../../ui/CardZoom.tsx';
import { MOOD_WORDS } from './words.ts';

/** The card on the board, as printed. */
export function MoodCard({ seat }: { seat: SeatView }) {
  const { mood } = seat.summary as HundredsSummary;
  return (
    <BoardPart aria-label="Mood" className="flex min-h-0 justify-center">
      <img
        src={cardArt(mood)}
        alt={`${MOODS[mood].name}. ${MOOD_WORDS[mood].text}`}
        {...reads(mood)}
        className="h-full max-w-full rounded-md object-contain shadow"
      />
    </BoardPart>
  );
}

/** Those the warlord can choose from now, side by side. What is printed on the cards is too small to read here. */
export function MoodChoice({ options }: { options: Option[] }) {
  return (
    <BoardPart aria-label="Choose a mood" className="flex min-h-0 flex-col">
      <Heading part="mood" className="text-sm leading-5 text-(--on-board)">
        Choose a mood
      </Heading>
      <div className="flex min-h-0 flex-1 gap-1">
        {options.map(({ id }) => {
          const { short, text } = MOOD_WORDS[id as Mood];
          const { name } = MOODS[id as Mood];
          return (
            <button
              key={id}
              type="button"
              aria-description={text}
              {...reads(id)}
              className="board-piece board-piece-can min-w-0 max-w-36 flex-1 overflow-hidden bg-[#fffdf8] text-[#23201a]"
              onClick={() => gesture({ type: 'pick', picks: { id } })}
            >
              <span className="flex h-full w-full flex-col">
                {/* The rat on the card. */}
                <span
                  className="min-h-0 w-full flex-1 bg-size-[125%] bg-[50%_40%]"
                  style={{ backgroundImage: `url("${cardArt(id)}")` }}
                />
                <span className="px-0.5 pt-0.5 pb-1 text-center text-[0.6875rem] leading-tight text-balance">
                  <strong className="block font-heading text-sm leading-4.5 font-normal">{name}</strong>
                  {short}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </BoardPart>
  );
}
