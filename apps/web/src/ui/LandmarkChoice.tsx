import { LANDMARKS } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { landmarkArt } from '../lib/art.ts';
import { count } from '../lib/names.ts';
import { send, useRoom } from '../lib/store.ts';
import { LawRef } from './LawRef.tsx';
import { ChoiceSheet, TableThing } from './TableThing.tsx';

const ID = 'landmarks';
const NONE = { count: 0 as const, from: LANDMARKS.map((x) => x.id) };
const NUMBERS = [
  [0, 'None'],
  [1, 'One'],
  [2, 'Two'],
] as const;

/** How many landmarks this game is played with (Law 19.5). */
export function LandmarkChoice({ room }: { room: RoomState }) {
  const { count: n, from } = room.landmarks ?? NONE;
  return (
    <TableThing
      sheet={ID}
      name={
        n === 0
          ? 'No landmarks'
          : from.length === n
            ? count(n, 'landmark')
            : `${count(n, 'landmark')} out of ${from.length}`
      }
      button={room.you === null ? 'See all' : 'Change'}
      label={room.you === null ? 'See all landmarks' : 'Change landmarks'}
      picture={
        <img
          src={landmarkArt(from[0] ?? 'tower')}
          alt=""
          className={`h-11 max-w-18 object-contain ${n === 0 ? 'opacity-40 grayscale' : ''}`}
        />
      }
    >
      <Landmarks room={room} />
    </TableThing>
  );
}

function Landmarks({ room }: { room: RoomState }) {
  const { status, busy } = useRoom();
  const { count: n, from } = room.landmarks ?? NONE;
  const isPlayer = room.you !== null;
  const off = busy || status !== 'live';
  return (
    <ChoiceSheet id={ID} title="Landmarks">
      <p className="mt-1 text-sm">
        They are dealt at random when the game starts. The last player places the first one, the player before
        them the second, and then the factions set up. <LawRef rule="19.5" />
      </p>
      <fieldset aria-label="How many landmarks" className="mt-3 flex items-center gap-2">
        <span className="text-sm font-medium">How many:</span>
        {NUMBERS.map(([number, name]) => (
          <button
            key={number}
            type="button"
            aria-pressed={n === number}
            className={`btn ${n === number ? 'btn-main' : ''}`}
            disabled={!isPlayer || off || number > from.length}
            onClick={() => send({ type: 'chooseLandmarks', count: number, from })}
          >
            {name}
          </button>
        ))}
      </fieldset>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {LANDMARKS.map(({ id, name, text }) => {
          const isIn = from.includes(id);
          return (
            <li key={id} className="flex flex-col gap-1.5 rounded-lg border border-edge p-2.5">
              <div className={`flex-1 ${isIn ? '' : 'opacity-60 grayscale'}`}>
                <div className="flex items-center gap-2">
                  <img src={landmarkArt(id)} alt="" loading="lazy" className="h-10 max-w-16 object-contain" />
                  <h3 className="font-heading text-lg leading-tight">{name}</h3>
                </div>
                <p className="mt-1 text-sm leading-snug">{text}</p>
              </div>
              <label className="flex items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={isIn}
                  aria-label={`${name} can be dealt`}
                  // As many as are dealt have to be left.
                  disabled={!isPlayer || off || (isIn && from.length <= Math.max(n, 1))}
                  onChange={() =>
                    send({
                      type: 'chooseLandmarks',
                      count: n,
                      from: isIn ? from.filter((x) => x !== id) : [...from, id],
                    })
                  }
                />
                Can be dealt
              </label>
            </li>
          );
        })}
      </ul>
    </ChoiceSheet>
  );
}
