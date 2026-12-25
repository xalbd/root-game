import type { RoomState } from '@root/protocol';
import { DeckChoice } from './DeckChoice.tsx';
import { HirelingChoice } from './HirelingChoice.tsx';
import { LandmarkChoice } from './LandmarkChoice.tsx';
import { MapChoice } from './MapChoice.tsx';
import { SetupChoice } from './SetupChoice.tsx';

/** What this game will be played with. Any player can change it, and everybody sees it at once. */
export const TableChoice = ({ room }: { room: RoomState }) => (
  <section
    aria-label="Map, deck, landmarks, hirelings and setup"
    className="note order-2 grid gap-1 p-2 pr-4"
  >
    <MapChoice room={room} />
    <DeckChoice room={room} />
    <LandmarkChoice room={room} />
    <HirelingChoice room={room} />
    <SetupChoice room={room} />
  </section>
);
