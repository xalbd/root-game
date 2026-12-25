import { DECKS } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { cardArt } from '../lib/art.ts';
import { DECK_INTROS, ownCards } from '../lib/decks.ts';
import { suitName } from '../lib/names.ts';
import { send, useRoom } from '../lib/store.ts';
import { LawRef } from './LawRef.tsx';
import { ChoiceSheet, TableThing } from './TableThing.tsx';

const ID = 'decks';

/** The deck of this game. */
export function DeckChoice({ room }: { room: RoomState }) {
  const deck = DECKS.find((d) => d.id === room.deckId);
  if (!deck) return null;
  return (
    <TableThing
      sheet={ID}
      name={`${deck.name} deck`}
      button={room.you === null ? 'See all' : 'Change'}
      label={room.you === null ? 'See all decks' : 'Change deck'}
      picture={
        <span className="flex h-13 items-center" aria-hidden="true">
          {ownCards(deck.id)
            .slice(0, 3)
            .map((card, i) => (
              <img
                key={card.id}
                src={cardArt(card.id)}
                alt=""
                className={`h-11 rounded-xs shadow ${['-rotate-6', '-ml-4', '-ml-4 rotate-6'][i]}`}
              />
            ))}
        </span>
      }
    >
      <Decks room={room} />
    </TableThing>
  );
}

function Decks({ room }: { room: RoomState }) {
  const { status, busy } = useRoom();
  return (
    <ChoiceSheet id={ID} title="Decks">
      <p className="mt-1 text-sm">
        Every deck has the same ambush, dominance and item cards. What differs are the other cards you can
        craft. <LawRef rule="19.2" />
      </p>
      <ul className="mt-3 grid gap-4">
        {DECKS.map((deck) => {
          const isChosen = deck.id === room.deckId;
          return (
            <li
              key={deck.id}
              className={`grid gap-2 rounded-lg border-2 p-3 ${isChosen ? 'border-ink bg-white/50' : 'border-edge'}`}
            >
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <h3 className="font-heading text-xl leading-tight">{deck.name}</h3>
                  <p className="text-sm leading-snug">{DECK_INTROS[deck.id]}</p>
                </div>
                {isChosen && <p className="text-sm font-medium">This game's deck</p>}
                {!isChosen && room.you !== null && (
                  <button
                    type="button"
                    className="btn btn-main"
                    aria-label={`Play with the ${deck.name} deck`}
                    disabled={busy || status !== 'live'}
                    popoverTarget={ID}
                    popoverTargetAction="hide"
                    onClick={() => send({ type: 'chooseDeck', deck: deck.id })}
                  >
                    Use this deck
                  </button>
                )}
              </div>
              <details>
                <summary className="w-fit cursor-pointer text-sm font-medium underline">
                  See its {ownCards(deck.id).length} cards
                </summary>
                <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
                  {ownCards(deck.id).map((card) => (
                    <li key={card.id}>
                      <img
                        src={cardArt(card.id)}
                        alt={`${card.name} (${suitName(card.suit)}): ${card.kind === 'effect' ? card.text : ''}`}
                        loading="lazy"
                        className="w-full rounded-md shadow-sm"
                      />
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          );
        })}
      </ul>
    </ChoiceSheet>
  );
}
