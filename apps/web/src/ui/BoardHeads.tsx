import type { FactionId } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { headsArt, portraitArt, stripArt } from '../lib/art.ts';
import { WoodenIcon } from './Wooden.tsx';

const hide = (e: { currentTarget: HTMLElement }) => {
  e.currentTarget.hidden = true;
};

/** The animal that looks over the edge of a faction board. It is left out where what is written needs the room. */
export const BoardHeads = ({ faction }: { faction: FactionId }) => (
  <span
    aria-hidden="true"
    className="fades-out pointer-events-none -mb-1.5 flex h-9 w-14 shrink-0 items-end justify-center self-end @max-[66rem]:hidden"
  >
    <img src={headsArt(faction)} alt="" draggable={false} onError={hide} className="h-full max-w-none" />
  </span>
);

/** The name of a faction beside its animals: the whole strip where it fits, only the faces where it is `narrow`. */
export const BoardTitle = ({
  faction,
  name,
  as: Heading,
  narrow = false,
  isLow = false,
  isPacked = false,
}: {
  faction: FactionId;
  name: string;
  as: 'h3' | 'h4';
  narrow?: boolean;
  isLow?: boolean;
  /** In a wide window there are so many side by side that only the figure fits beside the name. */
  isPacked?: boolean;
}) => {
  const { isBot } = factionUi(faction);
  return (
    <div className={`-mb-2 flex items-end ${isLow ? 'h-13' : 'h-16'} ${isPacked ? 'xl:h-10' : ''}`}>
      <Heading
        className={`shrink-0 self-center pl-1 font-heading leading-none text-(--on-board) ${narrow ? 'text-xl' : 'text-2xl'} ${isPacked ? 'xl:min-w-0 xl:shrink xl:text-[1.05rem]' : ''}`}
      >
        {name}
      </Heading>
      <span
        aria-hidden="true"
        className={`fades-in pointer-events-none flex min-w-0 flex-1 items-end self-stretch overflow-hidden ${narrow ? 'justify-end-safe' : 'justify-end'} ${isPacked ? 'xl:hidden' : ''}`}
      >
        <img
          src={isBot ? portraitArt(faction) : narrow ? headsArt(faction) : stripArt(faction)}
          alt=""
          draggable={false}
          onError={hide}
          className={`max-w-none ${isLow ? 'h-12' : 'h-14'}`}
        />
      </span>
      {isPacked && (
        <WoodenIcon faction={faction} className="mb-2 ml-auto size-8 shrink-0 self-center max-xl:hidden" />
      )}
    </div>
  );
};
