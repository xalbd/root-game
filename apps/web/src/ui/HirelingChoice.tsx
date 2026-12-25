import {
  getHirelingCard,
  HIRELING_COUNT,
  type HirelingId,
  isBotTable,
  OFFERED_HIRELINGS,
} from '@root/engine';
import type { RoomState } from '@root/protocol';
import { factionUi } from '../factions/index.ts';
import { cardArt, hirelingCard } from '../lib/art.ts';
import { count } from '../lib/names.ts';
import { send, useRoom } from '../lib/store.ts';
import { HirelingWords } from './CardFace.tsx';
import { LawRef } from './LawRef.tsx';
import { ChoiceSheet, TableThing } from './TableThing.tsx';
import { WoodenIcon } from './Wooden.tsx';

const ID = 'hirelings';
const ALL = OFFERED_HIRELINGS.map((x) => x.id);

/** The hireling cards that can be dealt in this room, or an empty list. */
const chosenIn = (room: RoomState): HirelingId[] => room.hirelings ?? [];

/** Whether this game is played with hirelings (Law 19.6). */
export function HirelingChoice({ room }: { room: RoomState }) {
  const from = chosenIn(room);
  return (
    <TableThing
      sheet={ID}
      name={
        from.length === 0
          ? 'No hirelings'
          : from.length === HIRELING_COUNT
            ? count(HIRELING_COUNT, 'hireling')
            : `${count(HIRELING_COUNT, 'hireling')} out of ${from.length}`
      }
      button={room.you === null ? 'See all' : 'Change'}
      label={room.you === null ? 'See all hirelings' : 'Change hirelings'}
      picture={
        <WoodenIcon
          faction={from[0] ?? ALL[0] ?? ''}
          className={`size-11 ${from.length === 0 ? 'opacity-40 grayscale' : ''}`}
        />
      }
    >
      <Hirelings room={room} />
    </TableThing>
  );
}

function Hirelings({ room }: { room: RoomState }) {
  const { status, busy } = useRoom();
  const from = chosenIn(room);
  const isOn = from.length > 0;
  const hasClockwork = isBotTable(room.players.flatMap((p) => p.faction ?? []));
  const off = room.you === null || busy || status !== 'live' || hasClockwork;
  const choose = (cards: HirelingId[]) => send({ type: 'chooseHirelings', from: cards });
  return (
    <ChoiceSheet id={ID} title="Hirelings">
      <p className="mt-1 text-sm">
        Three are dealt at random and set up before the factions. At 4, 8 and 12 points, whoever gets there
        first hires one for a few turns. Then it moves on to another player. <LawRef rule="22" />
      </p>
      <p className="mt-1 text-sm">
        With three players one of them shows its weaker side, with four players two do, and with more all
        three. <LawRef rule="19.6.2" />
      </p>
      {hasClockwork && (
        <p className="mt-2 text-sm font-medium">Clockwork bots play only without hirelings.</p>
      )}
      <fieldset aria-label="Play with hirelings" className="mt-3 flex items-center gap-2">
        <span className="text-sm font-medium">Play with hirelings:</span>
        {[false, true].map((on) => (
          <button
            key={String(on)}
            type="button"
            aria-pressed={isOn === on}
            className={`btn ${isOn === on ? 'btn-main' : ''}`}
            disabled={off}
            onClick={() => choose(on ? (isOn ? from : ALL) : [])}
          >
            {on ? 'Yes' : 'No'}
          </button>
        ))}
      </fieldset>
      <ul className="mt-3 grid gap-3 lg:grid-cols-2">
        {ALL.map((id) => {
          const { front, demoted, factions } = getHirelingCard(id);
          const isIn = from.includes(id);
          const without = factions.map((f) => factionUi(f).name);
          return (
            <li key={id} className="flex flex-col gap-1.5 rounded-lg border border-edge p-2.5">
              <div
                className={`grid flex-1 grid-cols-2 content-start gap-2 ${isOn && !isIn ? 'opacity-60 grayscale' : ''}`}
              >
                {[front, demoted].map((side) => (
                  <div key={side.id} className="grid content-start gap-1">
                    <img
                      src={cardArt(hirelingCard(side.id))}
                      alt=""
                      loading="lazy"
                      className="aspect-1241/749 w-full rounded-lg"
                    />
                    <h3 className="font-heading leading-tight">{side.name}</h3>
                    <HirelingWords hireling={side} />
                  </div>
                ))}
              </div>
              {without.length > 0 && (
                <p className="text-sm">Left out of games with the {without.join(' or the ')}.</p>
              )}
              {isOn && (
                <label className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={isIn}
                    aria-label={`${front.name} can be dealt`}
                    // As many as are dealt have to be left.
                    disabled={off || (isIn && from.length <= HIRELING_COUNT)}
                    onChange={() => choose(isIn ? from.filter((x) => x !== id) : [...from, id])}
                  />
                  Can be dealt
                </label>
              )}
            </li>
          );
        })}
      </ul>
    </ChoiceSheet>
  );
}
