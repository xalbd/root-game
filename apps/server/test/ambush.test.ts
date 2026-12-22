import { evictDurableObject, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { expect, test } from 'vitest';
import { attackIntoAmbush, type Game, play, startGame, stubOf, sync, Tab, until } from './helpers.ts';

/* Saying no to ambushes in advance. */

const tab = (game: Game, seat: number) => game.seats[seat] as Tab;
const alarmOf = (code: string) => runInDurableObject(stubOf(code), (_, { storage }) => storage.getAlarm());

async function sayNo(game: Game, seat: number, on = true) {
  const told = game.all.map((t) => t.messages.length);
  tab(game, seat).send({ type: 'declineAmbushes', on });
  await until(() => tab(game, seat).latest.declinesAmbushes === on);
  return game.all.filter((t, i) => t.messages.length !== told[i]);
}

test('an ambush is declined after a while, and until then nobody can tell', async () => {
  const game = await startGame();
  const { attacker, defender } = await attackIntoAmbush(game);
  const asked = game.spectator.latest;

  // Said while the question is open. Nobody else gets as much as a message.
  expect(await sayNo(game, defender)).toEqual([tab(game, defender)]);
  await until(() => tab(game, defender).latest.declinesAmbushes);
  const alarm = (await alarmOf(game.code)) ?? 0;
  expect(alarm).toBeGreaterThan(Date.now() + 1000);
  expect(alarm).toBeLessThan(Date.now() + 9000);
  expect(tab(game, defender).latest.view?.decisions[0]?.kind).toBe('battle.ambush');
  const watching = await Tab.enter(game.code);
  expect(watching.latest).toEqual({ ...asked, log: watching.latest.log });
  expect(JSON.stringify(watching.latest)).not.toContain('"declinesAmbushes":true');

  // Too early: it goes back to sleep for the same time. Asleep or not, it answers when it is due.
  await runDurableObjectAlarm(stubOf(game.code));
  expect(game.spectator.latest.version).toBe(asked.version);
  expect(await alarmOf(game.code)).toBe(alarm);
  await runInDurableObject(stubOf(game.code), (_, { storage }) => {
    storage.sql.exec(`UPDATE meta SET json = json_set(json, '$.declineAt.time', 0)`);
  });
  await evictDurableObject(stubOf(game.code));
  await runDurableObjectAlarm(stubOf(game.code));
  await sync(game.all, asked.version + 1);
  const entry = game.spectator.log.at(-1);
  expect(entry).toMatchObject({ type: 'step', seat: defender });
  expect(entry && 'events' in entry && entry.events[0]).toMatchObject({ type: 'ambushDeclined' });
  expect(await alarmOf(game.code)).toBeGreaterThan(Date.now() + 80 * 24 * 60 * 60 * 1000);
  expect(tab(game, attacker).latest.declinesAmbushes).toBe(false);
});

test('it ends when their next turn begins, and can be taken back before', async () => {
  const game = await startGame();
  await sayNo(game, 0); // for the round after this turn
  await play(game, 0, 'end');
  expect(tab(game, 0).latest.declinesAmbushes).toBe(true);
  await sayNo(game, 0, false);
  await sayNo(game, 0);
  await play(game, 1, 'end');
  expect(tab(game, 0).latest.declinesAmbushes).toBe(false);
});

test('whoever changes their mind in time is not answered for', async () => {
  const game = await startGame();
  const { defender, card } = await attackIntoAmbush(game);
  await sayNo(game, defender);
  await sayNo(game, defender, false);
  await runDurableObjectAlarm(stubOf(game.code));
  await play(game, defender, `ambush:${card}`);
  expect(game.spectator.latest.view?.discard).toContain(card);
});
