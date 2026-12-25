import { isInBoxes, MAPS } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { MAP_INTROS } from '../lib/maps.ts';
import { send, useRoom } from '../lib/store.ts';
import { LawRef } from './LawRef.tsx';
import { MiniMap } from './MiniMap.tsx';
import { ChoiceSheet, TableThing } from './TableThing.tsx';

const ID = 'maps';

/** The map of this game. */
export function MapChoice({ room }: { room: RoomState }) {
  const map = MAPS.find((m) => m.id === room.map);
  if (!map) return null;
  return (
    <TableThing
      sheet={ID}
      name={`${map.name} map`}
      button={room.you === null ? 'See all' : 'Change'}
      label={room.you === null ? 'See all maps' : 'Change map'}
      picture={<MiniMap map={map} className="h-13 w-18 rounded-sm" />}
    >
      <Maps room={room} />
    </TableThing>
  );
}

function Maps({ room }: { room: RoomState }) {
  const { status, busy } = useRoom();
  return (
    <ChoiceSheet id={ID} title="Maps">
      <p className="mt-1 text-sm">
        On every map but Autumn, the suits of the clearings are dealt at random. <LawRef rule="19.1" />
        {room.boxes &&
          MAPS.some((map) => !isInBoxes(room.boxes, 'maps', map.id)) &&
          ' Expansions bring more maps.'}
      </p>
      <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MAPS.filter((map) => isInBoxes(room.boxes, 'maps', map.id)).map((map) => {
          const isChosen = map.id === room.map;
          const intro = MAP_INTROS[map.id];
          return (
            <li
              key={map.id}
              className={`grid grid-rows-[auto_1fr_auto] gap-2 rounded-lg border-2 p-2 ${
                isChosen ? 'border-ink bg-white/50' : 'border-edge'
              }`}
            >
              <MiniMap map={map} className="aspect-[3/2] w-full rounded-sm" />
              <div className="px-1">
                <h3 className="flex items-center justify-between font-heading text-xl leading-tight">
                  {map.name} {intro && <LawRef rule={intro.law} />}
                </h3>
                <p className="text-sm leading-snug">{intro?.text}</p>
              </div>
              <div className="flex min-h-9 items-center justify-end px-1">
                {isChosen && <p className="text-sm font-medium">This game's map</p>}
                {!isChosen && room.you !== null && (
                  <button
                    type="button"
                    className="btn btn-main"
                    aria-label={`Play on the ${map.name} map`}
                    disabled={busy || status !== 'live'}
                    popoverTarget={ID}
                    popoverTargetAction="hide"
                    onClick={() => send({ type: 'chooseMap', map: map.id })}
                  >
                    Play here
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </ChoiceSheet>
  );
}
