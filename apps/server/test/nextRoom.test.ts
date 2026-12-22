import { evictDurableObject, runInDurableObject } from 'cloudflare:test';
import { expect, test } from 'vitest';
import { type Game, play, startGame, stubOf, Tab, until } from './helpers.ts';

/* Playing again with the same people. */

const seat = (game: Game, n: number) => game.seats[n] as Tab;
const NEXT = 'BCDFGH';

async function finish(game: Game) {
  await runInDurableObject(stubOf(game.code), (_, { storage }) => {
    storage.sql.exec(
      `UPDATE meta SET json = json_set(json, '$.game.state.seats[1].score', 29, '$.game.state.hands[1]', json('["ambush-fox-1"]'))`,
    );
  });
  await evictDurableObject(stubOf(game.code));
  await play(game, 0, 'battle:c6:1');
  await play(game, 1, 'ambush:ambush-fox-1');
  await play(game, 0, 'decline');
  expect(game.spectator.latest.status).toBe('finished');
}

test('after the game, the first new room is where everybody can go', async () => {
  const game = await startGame();
  await finish(game);
  const by = seat(game, 1).latest.you;
  seat(game, 1).send({ type: 'nextRoom', code: NEXT });
  await until(() => game.all.every((t) => t.latest.next !== null));
  for (const t of game.all) expect(t.latest.next).toEqual({ code: NEXT, by });

  seat(game, 0).send({ type: 'nextRoom', code: 'ZZZZZZ' });
  expect(await seat(game, 0).error()).toMatchObject({ detail: 'next-room-exists' });

  await evictDurableObject(stubOf(game.code));
  expect((await Tab.enter(game.code)).latest.next).toEqual({ code: NEXT, by });
});

test('not during the game, and not by someone who only watches', async () => {
  const game = await startGame();
  seat(game, 0).send({ type: 'nextRoom', code: NEXT });
  expect(await seat(game, 0).error()).toMatchObject({ detail: 'not-over' });
  await finish(game);
  game.spectator.send({ type: 'nextRoom', code: NEXT });
  expect(await game.spectator.error()).toMatchObject({ error: 'not-a-player' });
  seat(game, 0).send({ type: 'nextRoom', code: game.code });
  expect(await seat(game, 0).error()).toMatchObject({ error: 'bad-message' });
  expect(seat(game, 0).latest.next).toBeNull();
});
