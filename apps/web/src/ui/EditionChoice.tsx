import { EXPANSIONS, isFactionIn, isInBoxes, SECONDS } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { factionUi } from '../factions/index.ts';
import { boxArt } from '../lib/art.ts';
import { count } from '../lib/names.ts';
import { send, useRoom } from '../lib/store.ts';

/** Those whose factions or map are on the table, so that nobody loses anything by choosing boxes again. */
const boxesInUse = (room: RoomState): string[] =>
  EXPANSIONS.filter(
    ({ id }) =>
      room.players.some((p) => p.faction && !isFactionIn(allBut(id), p.faction)) ||
      !isInBoxes(allBut(id), 'maps', room.map),
  ).map(({ id }) => id);
const allBut = (id: string) => EXPANSIONS.map((x) => x.id).filter((x) => x !== id);

const useChoose = (room: RoomState) => {
  const { status, busy } = useRoom();
  return {
    off: room.you === null || busy || status !== 'live',
    choose: (boxes: string[] | null) => send({ type: 'chooseBoxes', boxes }),
  };
};

/** Whether the factions come from the boxes that are chosen, or from all there are. */
export function EditionOrAll({ room }: { room: RoomState }) {
  const { off, choose } = useChoose(room);
  if (room.you === null) {
    return room.boxes === null ? <p className="text-sm text-on-wood">Any faction can be played</p> : null;
  }
  return (
    <fieldset aria-label="What to choose from" className="flex gap-1.5">
      {[true, false].map((byBox) => {
        const isOn = (room.boxes !== null) === byBox;
        return (
          <button
            key={String(byBox)}
            type="button"
            aria-pressed={isOn}
            className={`btn ${isOn ? 'btn-main' : ''}`}
            disabled={off}
            onClick={() => !isOn && choose(byBox ? boxesInUse(room) : null)}
          >
            {byBox ? 'By edition' : 'Any faction'}
          </button>
        );
      })}
    </fieldset>
  );
}

/** Which boxes this game is played with, as if from a shelf: the base game and any expansions. */
export function Boxes({ room }: { room: RoomState }) {
  const { off } = useChoose(room);
  const { boxes } = room;
  if (!boxes) return null;
  const canChoose = room.you !== null;
  return (
    <section aria-labelledby="edition" className="note grid gap-1.5 p-2">
      <h3 id="edition" className="px-1 text-sm leading-tight font-semibold">
        {canChoose
          ? 'Which boxes do you play with? Click an expansion to add it to the base game.'
          : 'This game is played with the boxes that have a tick.'}
      </h3>
      <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-[4fr_5fr_5fr_5fr_5fr]">
        <li className="flex items-center gap-2 rounded-lg border-2 border-ink bg-white/50 p-1.5">
          <Box id="base" name="Base game" about="Always in" isIn canChoose={canChoose} />
        </li>
        {EXPANSIONS.map(({ id, name, factions, maps }) => {
          const isIn = boxes.includes(id);
          const about = [
            ...factions.filter((x) => !SECONDS.includes(x)).map((x) => factionUi(x).name),
            ...(maps.length > 0 ? [count(maps.length, 'map')] : []),
          ];
          const box = <Box {...{ id, name, isIn, canChoose }} about={about.join(', ')} />;
          const look = `flex items-center gap-2 rounded-lg border-2 p-1.5 text-left ${
            isIn ? 'border-ink bg-white/50' : 'border-edge'
          }`;
          if (!canChoose) {
            return (
              <li key={id} className={look}>
                {box}
              </li>
            );
          }
          return (
            <li key={id} className="grid">
              <button
                type="button"
                aria-pressed={isIn}
                disabled={off}
                onClick={() => send({ type: 'chooseBox', box: id, isIn: !isIn })}
                className={`${look} enabled:cursor-pointer enabled:hover:border-ink`}
              >
                {box}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const Box = ({
  id,
  name,
  about,
  isIn,
  canChoose,
}: {
  id: string;
  name: string;
  about: string;
  isIn: boolean;
  canChoose?: boolean;
}) => (
  <>
    <img
      src={boxArt(id)}
      alt=""
      className={`w-18 shrink-0 object-contain drop-shadow-md ${isIn ? '' : 'opacity-70 grayscale-50'}`}
    />
    <span className="min-w-0 leading-tight">
      <strong className="block text-sm leading-tight font-semibold">
        {(isIn || canChoose) && <span aria-hidden="true">{isIn ? '✓ ' : '+ '}</span>}
        {name}
        {!canChoose && <span className="sr-only">{isIn ? ', in this game' : ', not in this game'}</span>}
      </strong>
      <span className="block text-xs leading-tight">{about}</span>
    </span>
  </>
);
