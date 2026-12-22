import { OFFERED_FACTIONS } from '@root/engine';
import { ROOM_CODE_LENGTH } from '@root/protocol';
import { type SubmitEvent, useEffect, useState } from 'react';
import { createRoom } from '../lib/api.ts';
import { navigate, readCode, roomPath } from '../lib/router.ts';
import { HowToPlay, HowToPlayButton } from './HowToPlay.tsx';
import { PlayerMark } from './PlayerMark.tsx';

export function Home() {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    document.title = 'Root';
  }, []);

  async function create() {
    setCreating(true);
    setError(null);
    try {
      navigate(roomPath((await createRoom()).code));
    } catch (e) {
      setError((e as Error).message);
      setCreating(false);
    }
  }

  function open(e: SubmitEvent) {
    e.preventDefault();
    const found = readCode(code);
    if (found) navigate(roomPath(found));
    else setError(`A room code is ${ROOM_CODE_LENGTH} letters, without vowels.`);
  }

  return (
    <main className="before-game mx-auto grid min-h-dvh max-w-md content-center gap-5 p-4">
      <header className="grid justify-items-center gap-2 text-center text-on-wood">
        <div className="flex gap-3">
          {OFFERED_FACTIONS.map((id) => (
            <PlayerMark key={id} faction={id} className="size-16" />
          ))}
        </div>
        <h1 className="font-heading text-7xl leading-none">Root</h1>
        <p>Play the woodland board game online with your friends.</p>
        <HowToPlayButton />
        <HowToPlay factions={OFFERED_FACTIONS} />
      </header>
      <section className="panel shadow-lg grid gap-3 p-4">
        <h2 className="text-lg font-semibold">New game</h2>
        <p className="text-sm text-muted">Create a room, then send its link to one, two or three friends.</p>
        <button type="button" className="btn btn-main" disabled={creating} onClick={create}>
          {creating ? 'Creating…' : 'Create a room'}
        </button>
      </section>
      <form className="panel shadow-lg grid gap-3 p-4" onSubmit={open}>
        <label htmlFor="code" className="text-lg font-semibold">
          Have a room code?
        </label>
        <div className="flex gap-2">
          <input
            id="code"
            className="field uppercase placeholder:normal-case"
            placeholder="Code or link"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button type="submit" className="btn min-h-11!" disabled={!code.trim()}>
            Open
          </button>
        </div>
      </form>
      <p role="alert" className="min-h-6 text-center font-medium text-on-wood">
        {error}
      </p>
      <p className="text-center text-xs text-on-wood">
        An unofficial fan project, not made or endorsed by Leder Games. Root is a game by Leder Games, with
        art by Kyle Ferrin. The card, item and faction artwork is theirs.
      </p>
    </main>
  );
}
