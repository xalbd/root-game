import type { FactionId } from '@root/engine';
import { headsArt, stripArt } from '../lib/art.ts';

const hide = (e: { currentTarget: HTMLElement }) => {
  e.currentTarget.hidden = true;
};

/** The animal that looks over the edge of a faction board. It gives way to what is written there. */
export const BoardHeads = ({ faction }: { faction: FactionId }) => (
  <span
    aria-hidden="true"
    className="fades-out pointer-events-none -mb-1.5 flex h-8.5 min-w-0 shrink-[9999] items-end justify-center self-end"
  >
    <img src={headsArt(faction)} alt="" draggable={false} onError={hide} className="h-full max-w-none" />
  </span>
);

/** The whole strip with the name of a faction, as much of it as there is room for. */
export const BoardTitle = ({
  faction,
  name,
  as: Heading,
  size = 'text-2xl',
}: {
  faction: FactionId;
  name: string;
  as: 'h3' | 'h4';
  size?: string;
}) => (
  <div className="-mb-2 flex h-16 items-end">
    <Heading className={`shrink-0 self-center pl-1 font-heading ${size} leading-none text-(--on-board)`}>
      {name}
    </Heading>
    <span aria-hidden="true" className="fades-in pointer-events-none relative flex-1 self-stretch">
      <img
        src={stripArt(faction)}
        alt=""
        draggable={false}
        onError={hide}
        className="absolute right-0 bottom-0 h-14 max-w-none"
      />
    </span>
  </div>
);
