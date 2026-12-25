import {
  type Boxes,
  clashIn,
  draftFrom,
  type FactionId,
  isBotTable,
  isFactionIn,
  OFFERED_FACTIONS,
  playsLike,
  rules,
  SECONDS,
} from '@root/engine';
import type { RoomState } from '@root/protocol';
import { factionUi } from '../factions/index.ts';
import { cardArt, setupCard } from '../lib/art.ts';
import { send, useRoom } from '../lib/store.ts';
import { LawRef } from './LawRef.tsx';
import { ChoiceSheet, TableThing } from './TableThing.tsx';

const ID = 'setup';

type Advanced = RoomState['advanced'] | null;
const WAYS: {
  name: string;
  text: string;
  law: string;
  is: (a: Advanced) => boolean;
  /** Those in this game's boxes are dealt. */
  isDraft?: true;
}[] = [
  {
    name: 'Standard setup',
    text: 'Everybody chooses a faction here, sets it up as its board says, and starts with three cards.',
    law: '5',
    is: (a) => !a,
  },
  {
    name: 'Advanced setup',
    text: 'Everybody chooses a faction here. The last player sets up first and may start almost anywhere, not only in a corner. Then everybody gets five cards and keeps three.',
    law: '19.8.3',
    is: (a) => a?.from === null,
  },
  {
    name: 'Advanced setup with a draft',
    text: 'The same, but factions are dealt after the start, one more than there are players. The last player chooses first, then sets up at once.',
    law: '19.8',
    is: (a) => !!a?.from,
    isDraft: true,
  },
];

/** How the factions are chosen and set up (Law 5, 19). */
export function SetupChoice({ room }: { room: RoomState }) {
  const way = WAYS.find((x) => x.is(room.advanced));
  return (
    <TableThing
      sheet={ID}
      name={room.advanced?.from ? 'Advanced setup, draft' : (way?.name ?? '')}
      button={room.you === null ? 'See all' : 'Change'}
      label={room.you === null ? 'See all setups' : 'Change setup'}
      picture={
        <span className="flex h-11 items-center" aria-hidden="true">
          {['marquise', 'eyrie'].map((id, i) => (
            <img
              key={id}
              src={cardArt(setupCard(id))}
              alt=""
              className={`h-10 rounded-xs shadow ${['-rotate-6', '-ml-4 rotate-6'][i]} ${room.advanced ? '' : 'opacity-40 grayscale'}`}
            />
          ))}
        </span>
      }
    >
      <Setups room={room} />
    </TableThing>
  );
}

function Setups({ room }: { room: RoomState }) {
  const { status, busy } = useRoom();
  const off = room.you === null || busy || status !== 'live';
  const pool = room.advanced?.from;
  const hasClockwork = isBotTable(room.players.flatMap((p) => p.faction ?? []));
  return (
    <ChoiceSheet id={ID} title="Setup">
      {hasClockwork && (
        <p className="mt-2 text-sm font-medium">Clockwork bots know only the standard setup.</p>
      )}
      <ul className="mt-3 grid gap-2">
        {WAYS.map(({ name, text, law, is, isDraft }, i) => {
          const isChosen = is(room.advanced);
          return (
            <li
              key={name}
              className={`flex items-center gap-4 rounded-lg border-2 p-3 ${isChosen ? 'border-ink bg-white/50' : 'border-edge'}`}
            >
              <div className="flex-1">
                <h3 className="font-heading text-xl leading-tight">{name}</h3>
                <p className="text-sm leading-snug">
                  {text} <LawRef rule={law} />
                </p>
              </div>
              {isChosen && <p className="text-sm font-medium">This game's setup</p>}
              {!isChosen && room.you !== null && (
                <button
                  type="button"
                  className="btn btn-main"
                  aria-label={`Play with: ${name}`}
                  disabled={off || hasClockwork}
                  onClick={() =>
                    send({
                      type: 'chooseSetup',
                      advanced: i === 0 ? null : { from: isDraft ? draftFrom(room.boxes) : null },
                    })
                  }
                >
                  Use this setup
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {pool && <Pool from={pool} boxes={room.boxes} off={off} />}
    </ChoiceSheet>
  );
}

/** Which factions can be dealt (Law 19.8.1). */
function Pool({ from, boxes, off }: { from: FactionId[]; boxes: Boxes; off: boolean }) {
  const toggle = (id: FactionId) => {
    // Without the first one, there is no second (Law 9.7).
    if (from.includes(id)) return from.filter((x) => x !== id && playsLike(x) !== id);
    // Two that can't be in one game take each other's place (Law 18.2.1).
    return [...new Set([...from.filter((x) => !clashIn([x, id])), playsLike(id), id])];
  };
  return (
    <section aria-labelledby="draft-pool" className="mt-4">
      <h3 id="draft-pool" className="font-heading text-xl leading-tight">
        Factions that can be dealt
      </h3>
      <p className="text-sm leading-snug">
        One militant faction is always among them, with a sword on its card. The Vagabond and the Knaves are
        never in the same game. A second Vagabond is for adventurous groups. <LawRef rule="19.8.1" />
      </p>
      <ul className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
        {[...OFFERED_FACTIONS, ...SECONDS]
          .filter((id) => isFactionIn(boxes, id))
          .map((id) => {
            const { name } = factionUi(id);
            const isIn = from.includes(id);
            return (
              <li key={id} className="grid content-start gap-1">
                <img
                  src={cardArt(setupCard(id))}
                  alt={rules.factions[id]?.isMilitant ? 'Militant' : ''}
                  loading="lazy"
                  className={`aspect-598/830 w-full rounded-md shadow-sm ${isIn ? '' : 'opacity-45 grayscale'}`}
                />
                <label className="flex items-start gap-1.5 text-sm leading-tight">
                  <input
                    type="checkbox"
                    checked={isIn}
                    disabled={off}
                    onChange={() => send({ type: 'chooseSetup', advanced: { from: toggle(id) } })}
                  />
                  {name}
                </label>
              </li>
            );
          })}
      </ul>
    </section>
  );
}
