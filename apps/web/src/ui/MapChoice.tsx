import { MAPS } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { MAP_INTROS } from '../lib/maps.ts';
import { send, useRoom } from '../lib/store.ts';
import { LawRef } from './LawRef.tsx';
import { MiniMap } from './MiniMap.tsx';

const ID = 'maps';

/** The map this game will be played on. Any player can change it, and everybody sees it at once. */
export function MapChoice({ room }: { room: RoomState }) {
  const map = MAPS.find((m) => m.id === room.map);
  if (!map) return null;
  return (
    <section aria-label="Map" className="note order-2 flex items-center gap-3 p-2 pr-4">
      <MiniMap map={map} className="h-14 w-20 shrink-0 rounded-sm" />
      <h2 className="min-w-0 flex-1 leading-tight font-semibold">{map.name} map</h2>
      <button type="button" className="btn" popoverTarget={ID}>
        {room.you === null ? 'See maps' : 'Change map'}
      </button>
      <Maps room={room} />
    </section>
  );
}

function Maps({ room }: { room: RoomState }) {
  const { status, busy } = useRoom();
  return (
    <div
      id={ID}
      popover="auto"
      role="dialog"
      aria-labelledby="maps-title"
      className="note m-auto max-h-[90dvh] w-[58rem] max-w-[95vw] overflow-y-auto border-2 border-ink p-5 text-ink shadow-2xl backdrop:bg-black/45 max-lg:p-4"
    >
      <header className="flex items-center justify-between gap-4">
        <h2 id="maps-title" className="font-heading text-3xl leading-none">
          Maps
        </h2>
        <button type="button" className="btn" popoverTarget={ID} popoverTargetAction="hide">
          Close
        </button>
      </header>
      <p className="mt-1 text-sm">
        On every map but Autumn, the suits of the clearings are dealt at random. <LawRef rule="19.1" />
      </p>
      <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MAPS.map((map) => {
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
                <p className="text-sm leading-snug">
                  {intro?.text}
                </p>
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
    </div>
  );
}
