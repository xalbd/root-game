import { type BotChoice, CLOCKWORK, clashIn, type FactionId, isFactionIn } from '@root/engine';
import type { RoomState } from '@root/protocol';
import {
  type Chosen,
  cardsOf,
  charactersOf,
  LEVELS,
  levelOf,
  traitsOf,
} from '../factions/clockwork/choice.ts';
import { factionUi } from '../factions/index.ts';
import { cardArt } from '../lib/art.ts';
import { join as list } from '../lib/names.ts';
import { send, useRoom } from '../lib/store.ts';
import { boardColor } from './boardColor.ts';
import { LawRef } from './LawRef.tsx';
import { Portrait } from './Portrait.tsx';
import { ChoiceSheet } from './TableThing.tsx';

const ID = 'clockwork';
const AS_PRINTED: BotChoice = { level: 'default', traits: [] };

interface Props {
  room: RoomState;
  /** How many can play. */
  seats: number;
}

/** Leder's automated opponents, beside the factions that people play. */
export function ClockworkChoice({ room, seats }: Props) {
  const offered = CLOCKWORK.filter((id) => isFactionIn(room.boxes, id));
  const playing = offered.filter((id) => room.players.some((p) => p.faction === id));
  return (
    <li className="note grid min-w-0 content-between gap-2 p-3">
      <div className="grid gap-1.5">
        <h3 className="font-heading text-xl leading-none">Clockwork bots</h3>
        <div className="grid grid-cols-4 gap-y-1">
          {(playing.length > 0 ? playing : offered).map((id) => (
            <Portrait key={id} faction={id} className="h-11 w-full min-w-0" />
          ))}
        </div>
        {playing.length === 0 ? (
          <p className="text-sm leading-snug">
            Automated factions with simple boards of their own, as hard as you like.
          </p>
        ) : (
          <ul aria-label="Clockwork bots in this game" className="text-sm leading-snug">
            {playing.map((id) => (
              <li key={id}>
                <strong className="font-semibold">{factionUi(id).name}:</strong>{' '}
                {cardsOf(id, room.clockwork?.[id] ?? AS_PRINTED)
                  .map((x) => x.name)
                  .join(', ')}
              </li>
            ))}
          </ul>
        )}
      </div>
      <button type="button" className="btn justify-self-end" popoverTarget={ID}>
        {room.you === null ? 'See them' : playing.length === 0 ? 'Choose' : 'Change'}
        <span className="sr-only"> Clockwork bots</span>
      </button>
      <ChoiceSheet id={ID} title="Clockwork bots">
        <Bots room={room} seats={seats} />
      </ChoiceSheet>
    </li>
  );
}

function Bots({ room, seats }: Props) {
  const { status, busy } = useRoom();
  const off = room.you === null || busy || status !== 'live';
  const inTheWay = [
    ...(room.hirelings?.length ? ['the hirelings'] : []),
    ...(room.advanced ? ['the advanced setup'] : []),
  ];
  return (
    <>
      <p className="mt-1 text-sm">
        A card from the deck decides what each of them does in its turn. They have no hand and never bargain.
        Each takes the place of the faction it is built after. <LawRef rule="Rootbotics 3.2" />
      </p>
      {inTheWay.length > 0 && (
        <p role="status" className="mt-2 text-sm font-medium">
          They can't play with {list(inTheWay)}, which this game uses.
        </p>
      )}
      <ul className="mt-3 grid gap-3">
        {CLOCKWORK.filter((id) => isFactionIn(room.boxes, id)).map((id) => (
          <Bot
            key={id}
            {...{ id, room, off }}
            canJoin={inTheWay.length === 0}
            hasRoom={room.players.length < seats}
          />
        ))}
      </ul>
    </>
  );
}

interface BotProps {
  id: FactionId;
  room: RoomState;
  off: boolean;
  canJoin: boolean;
  hasRoom: boolean;
}
function Bot({ id, room, off, canJoin, hasRoom }: BotProps) {
  const { name, intro } = factionUi(id);
  const player = room.players.find((p) => p.faction === id);
  /** Those that never play together with it (Law of Rootbotics 3.2). */
  const rivals = player ? [] : room.players.filter((p) => p.faction && clashIn([p.faction, id]));
  const person = rivals.find((p) => !p.computer);
  const plays = (p: (typeof rivals)[number]) => `${p.name} (${factionUi(p.faction ?? '').name})`;
  return (
    <li aria-label={name} className="grid gap-3 rounded-lg border-2 border-edge p-3">
      <div className="flex items-center gap-4">
        <span
          className="faction-board grid h-20 w-22 shrink-0 place-items-center rounded-lg"
          style={boardColor({ faction: id })}
        >
          <Portrait faction={id} className="h-18 w-20" />
        </span>
        <div className="flex-1">
          <h3 className="font-heading text-xl leading-tight">{name}</h3>
          <p className="text-sm font-semibold">{intro?.difficulty}</p>
          <p className="text-sm leading-snug">{intro?.style}</p>
        </div>
        {rivals.length > 0 && (
          <p className="max-w-48 text-right text-sm leading-snug">
            {person ? `Not together with ${plays(person)}` : `Replaces ${list(rivals.map(plays))}`}
          </p>
        )}
        {room.you !== null && player && (
          <button
            type="button"
            className="btn"
            aria-label={`Remove the ${name}`}
            disabled={off}
            onClick={() => send({ type: 'removePlayer', playerId: player.id })}
          >
            Remove
          </button>
        )}
        {room.you !== null && !player && !person && (
          <button
            type="button"
            className="btn btn-main"
            aria-label={`Add the ${name}`}
            disabled={off || !(canJoin && (hasRoom || rivals.length > 0))}
            onClick={() => send({ type: 'addComputer', faction: id })}
          >
            Add
          </button>
        )}
      </div>
      {player && <HowItPlays id={id} choice={room.clockwork?.[id] ?? AS_PRINTED} off={off} />}
    </li>
  );
}

/** Law of Rootbotics 3.3 and, for the Vagabot, 7.3.1. */
function HowItPlays({ id, choice, off }: { id: FactionId; choice: BotChoice; off: boolean }) {
  const { level, traits, character } = choice;
  const choose = (change: Partial<BotChoice>) =>
    send({ type: 'chooseClockwork', faction: id, ...choice, ...change });
  const characters = charactersOf(id);
  const { name } = factionUi(id);
  return (
    <>
      <fieldset aria-label={`Difficulty of the ${name}`} className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Difficulty:</span>
        {(['easy', 'default', 'challenging', 'nightmare'] as const).map((x) => (
          <button
            key={x}
            type="button"
            aria-pressed={level === x}
            className={`btn ${level === x ? 'btn-main' : ''}`}
            disabled={off}
            onClick={() => choose({ level: x })}
          >
            {LEVELS[x]}
          </button>
        ))}
        <span className="min-w-64 flex-1 text-sm leading-snug">
          {levelOf(id, level).text} <LawRef rule="Rootbotics 3.3.1" />
        </span>
      </fieldset>
      <Cards
        title={`Traits of the ${name}`}
        note="Each one you tick makes it harder."
        law="Rootbotics 3.3.2"
        cards={traitsOf(id)}
        isIn={(x) => traits.includes(x)}
        onPick={(x) =>
          choose({ traits: traits.includes(x) ? traits.filter((y) => y !== x) : [...traits, x] })
        }
        off={off}
      />
      {characters.length > 0 && (
        <Cards
          title="Its character"
          note={
            character
              ? 'Untick it for one at random.'
              : 'Chosen at random after the start, unless you tick one.'
          }
          law="Rootbotics 7.3.1"
          cards={characters}
          hasPictures
          isIn={(x) => character === x}
          onPick={(x) => {
            const { character: _, ...rest } = choice;
            send({
              type: 'chooseClockwork',
              faction: id,
              ...rest,
              ...(character !== x && { character: x }),
            });
          }}
          off={off}
        />
      )}
    </>
  );
}

function Cards({
  title,
  note,
  law,
  cards,
  hasPictures = false,
  isIn,
  onPick,
  off,
}: {
  title: string;
  note: string;
  law: string;
  cards: Chosen[];
  /** Where each looks different. */
  hasPictures?: boolean;
  isIn: (id: string) => boolean;
  onPick: (id: string) => void;
  off: boolean;
}) {
  return (
    <fieldset aria-label={title}>
      <p className="text-sm">
        <strong className="font-medium">{title}.</strong> {note} <LawRef rule={law} />
      </p>
      <ul className="mt-1 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(({ id, name, text, card }) => (
          <li key={id}>
            <label
              className={`flex h-full cursor-pointer items-start gap-2 rounded-md border-2 p-2 text-sm leading-snug ${isIn(id) ? 'border-ink bg-white/50' : 'border-edge'}`}
            >
              <input
                type="checkbox"
                className="mt-0.5"
                checked={isIn(id)}
                disabled={off}
                aria-label={name}
                aria-describedby={`about-${id}`}
                onChange={() => onPick(id)}
              />
              <span className="flex-1">
                <strong className="font-semibold">{name}</strong>
                <span id={`about-${id}`} className="block">
                  {text}
                </span>
              </span>
              {hasPictures && card && (
                <img
                  src={cardArt(card)}
                  alt=""
                  loading="lazy"
                  className="aspect-535/729 w-18 rounded-md shadow-sm"
                />
              )}
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
