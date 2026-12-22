import { ROOM_CODE_LENGTH } from '@root/protocol';
import { type SubmitEvent, useEffect, useState } from 'react';
import { createRoom } from '../lib/api.ts';
import { navigate, readCode, roomPath } from '../lib/router.ts';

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
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-6 p-4">
      <header>
        <h1 className="text-4xl font-bold">Root</h1>
        <p className="mt-1 text-muted">Play the woodland board game online with your friends.</p>
      </header>
      <section className="panel grid gap-3 p-4">
        <h2 className="text-lg font-semibold">New game</h2>
        <p className="text-sm text-muted">Create a room, then send its link to one, two or three friends.</p>
        <button type="button" className="btn btn-main" disabled={creating} onClick={create}>
          {creating ? 'Creating…' : 'Create a room'}
        </button>
      </section>
      <form className="panel grid gap-3 p-4" onSubmit={open}>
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
      <p role="alert" className="min-h-6 font-medium">
        {error}
      </p>
      <p className="text-xs text-muted">
        An unofficial fan project, not made or endorsed by Leder Games. Root is a game by Leder Games, with
        art by Kyle Ferrin. The card, item and faction artwork is theirs.
      </p>
    </main>
  );
}
