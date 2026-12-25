import { evictDurableObject, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { OFFERED_HIRELINGS } from '@root/engine';
import { expect, test } from 'vitest';
import { createRoom, joinRoom, stubOf, Tab } from './helpers.ts';

async function against(...factions: string[]) {
  const code = await createRoom();
  const { token } = await joinRoom(code, 'Ann');
  const tab = await Tab.enter(code, token);
  tab.send({ type: 'chooseBoxes', boxes: null });
  tab.chooseFaction('orange');
  for (const faction of factions) tab.send({ type: 'addComputer', faction });
  await tab.state((s) => s.players.length === factions.length + 1);
  return { code, tab };
}

test('a computer player takes a seat with a faction, and can be removed', async () => {
  const { tab } = await against('blue', 'green');
  expect(tab.latest.players.slice(1)).toEqual([
    { id: 2, name: 'Bot Hazel', seat: null, faction: 'blue', connected: true, computer: true },
    { id: 3, name: 'Bot Clover', seat: null, faction: 'green', connected: true, computer: true },
  ]);
  tab.send({ type: 'addComputer', faction: 'green' });
  expect(await tab.error()).toMatchObject({ error: 'refused', detail: 'faction-taken' });
  tab.send({ type: 'removePlayer', playerId: 2 });
  expect((await tab.state((s) => s.players.length === 2)).players[1]?.id).toBe(3);
});

test('a computer player swaps factions with a person who wants its own', async () => {
  const { tab } = await against('blue');
  tab.chooseFaction('blue');
  const { players } = await tab.state((s) => s.players[0]?.faction === 'blue');
  expect(players[1]).toMatchObject({ computer: true, faction: 'orange' });
  // With nothing to give in return, it keeps what it has.
  tab.send({ type: 'chooseFaction', faction: null });
  await tab.state((s) => s.players[0]?.faction === null);
  tab.chooseFaction('orange');
  expect(await tab.error()).toMatchObject({ error: 'refused', detail: 'faction-taken' });
});

test('the Knaves and the Vagabond are never in one game, whoever plays them (Law 18.2.1)', async () => {
  const { tab } = await against('vagabond');
  tab.chooseFaction('knaves');
  expect(await tab.error()).toMatchObject({ error: 'refused', detail: 'faction-clash' });
  // Whoever plays the one may change to the other.
  tab.chooseFaction('vagabond');
  await tab.state((s) => s.players[0]?.faction === 'vagabond');
  tab.chooseFaction('knaves');
  await tab.state((s) => s.players[0]?.faction === 'knaves');
  tab.send({ type: 'addComputer', faction: 'vagabond' });
  expect(await tab.error()).toMatchObject({ error: 'refused', detail: 'faction-clash' });
});

test('a second Vagabond is the first as soon as there is no other (Law 9.7)', async () => {
  const { tab } = await against('vagabond', 'vagabond-2');
  const state = tab.latest;
  expect(state.players.slice(1).map((p) => p.faction)).toEqual(['vagabond', 'vagabond-2']);
  tab.send({ type: 'removePlayer', playerId: state.players[1]?.id ?? 0 });
  const { players } = await tab.state((s) => s.players.length === 2);
  expect(players[1]?.faction).toBe('vagabond');
});

test('nobody but the server plays a Clockwork bot, and everybody can choose how (Rootbotics 3.3)', async () => {
  const { code, tab } = await against('clockwork-marquise', 'clockwork-vagabot');
  expect(tab.latest.players[1]).toMatchObject({ computer: true, faction: 'clockwork-marquise' });
  const refused = async (detail: string) =>
    expect(await tab.error()).toMatchObject({ error: 'refused', detail });
  tab.chooseFaction('clockwork-eyrie');
  await refused('no-such-faction');
  tab.chooseFaction('clockwork-marquise');
  await refused('no-such-faction');
  // It takes the place of the other one (Rootbotics 3.2).
  tab.chooseFaction('marquise');
  await refused('faction-clash');
  tab.send({ type: 'chooseSetup', advanced: { from: null } });
  await refused('clockwork-alone');
  tab.send({ type: 'chooseHirelings', from: OFFERED_HIRELINGS.map((x) => x.id) });
  await refused('clockwork-alone');

  const choose = (faction: string, traits: string[], character?: string) =>
    tab.send({
      type: 'chooseClockwork',
      faction,
      level: 'nightmare',
      traits,
      ...(character && { character }),
    });
  choose('marquise', []);
  await refused('no-such-faction');
  choose('clockwork-marquise', ['swoop']);
  await refused('no-such-trait');
  choose('clockwork-marquise', [], 'thief');
  await refused('no-such-trait');
  choose('clockwork-marquise', ['iron-will', 'blitz']);
  choose('clockwork-vagabot', [], 'thief');
  const { clockwork } = await tab.state((s) => Object.keys(s.clockwork ?? {}).length === 2);
  expect(clockwork).toEqual({
    'clockwork-marquise': { level: 'nightmare', traits: ['blitz', 'iron-will'] },
    'clockwork-vagabot': { level: 'nightmare', traits: [], character: 'thief' },
  });
  await evictDurableObject(stubOf(code));
  tab.send({ type: 'start' });
  const { view, clockwork: saved } = await tab.state((s) => s.status === 'playing');
  expect(saved).toEqual(clockwork);
  const bot = view?.seats.find((s) => s.faction === 'clockwork-marquise');
  expect(bot?.summary).toMatchObject({ level: 'nightmare', traits: ['blitz', 'iron-will'] });
});

test('a Clockwork bot replaces the bot whose faction it stands for, but never a person', async () => {
  const { tab } = await against('marquise', 'eyrie');
  tab.send({ type: 'addComputer', faction: 'clockwork-eyrie' });
  const { players } = await tab.state((s) => s.players.some((p) => p.faction === 'clockwork-eyrie'));
  expect(players.map((p) => p.faction)).toContain('marquise');
  expect(players.map((p) => p.faction)).not.toContain('eyrie');
  expect(players).toHaveLength(3);
  const { faction } = players.find((p) => !p.computer) ?? {};
  tab.send({ type: 'chooseFaction', faction: 'alliance' });
  await tab.state((s) => s.players.some((p) => p.faction === 'alliance'));
  expect(faction).not.toBe('alliance');
  tab.send({ type: 'addComputer', faction: 'clockwork-alliance' });
  expect(await tab.error()).toMatchObject({ error: 'refused', detail: 'faction-clash' });
});

test('Clockwork bots are not added to a game with hirelings', async () => {
  const { tab } = await against('blue');
  tab.send({ type: 'chooseHirelings', from: OFFERED_HIRELINGS.map((x) => x.id) });
  tab.send({ type: 'addComputer', faction: 'clockwork-eyrie' });
  expect(await tab.error()).toMatchObject({ error: 'refused', detail: 'clockwork-alone' });
});

test('a game with five factions that start in corners is refused (Law 5)', async () => {
  const { tab } = await against('marquise', 'eyrie', 'duchy', 'cult', 'council');
  tab.send({ type: 'start' });
  expect(await tab.error()).toMatchObject({ error: 'refused', detail: 'corners-taken' });
});

test('computer players answer one question at a time, and stop when a person has to', async () => {
  const { code, tab } = await against('blue');
  tab.send({ type: 'start' });
  let state = await tab.state((s) => s.status === 'playing');
  const mine = () => state.view?.decisions.length ?? 0;
  for (let i = 0; i < 30 && mine() === 0; i++) {
    const { version } = state;
    expect(await runDurableObjectAlarm(stubOf(code))).toBe(true);
    state = await tab.state((s) => s.version > version);
    expect(state.version).toBe(version + 1);
  }
  expect(mine()).toBeGreaterThan(0);
  const { version } = state;
  await runDurableObjectAlarm(stubOf(code));
  tab.send({ type: 'declineAmbushes', on: false });
  expect((await tab.state()).version).toBe(version);
});

test('bots agree to every undo, so only people are asked', async () => {
  const { code, tab } = await against('blue');
  tab.send({ type: 'start' });
  let state = await tab.state((s) => s.status === 'playing');
  const answer = () => {
    const [d] = state.view?.decisions ?? [];
    // A bot may attack in the meantime.
    const option = d?.options.find((o) => ['end', 'decline'].includes(o.id)) ?? d?.options[0];
    if (d && option) tab.send({ type: 'intent', intent: { decisionId: d.id, optionId: option.id } });
    return d !== undefined;
  };
  // Until a bot has moved after a turn of ours.
  for (let i = 0; i < 60 && state.undo.mode !== 'ask'; i++) {
    const { version } = state;
    if (!answer()) await runDurableObjectAlarm(stubOf(code));
    state = await tab.state((s) => s.version > version);
  }
  const { version } = state;
  tab.send({ type: 'undo', expectedVersion: version, mode: 'ask' });
  state = await tab.state((s) => s.version > version);
  expect(state.undo.request).toBeNull();
  expect(state.view?.decisions).toHaveLength(1);
});

test('alone among bots, a person is not kept by a question they can only say no to', async () => {
  const { code, tab } = await against('blue');
  tab.send({ type: 'start' });
  let state = await tab.state((s) => s.status === 'playing');
  let isAnswered = false;
  for (let i = 0; i < 400 && !isAnswered && state.status === 'playing'; i++) {
    const { version } = state;
    const [d] = state.view?.decisions ?? [];
    const isIdle = d?.options.every((o) => o.id === 'decline');
    if (d && !isIdle) {
      const option = d.options.find((o) => o.id === 'end') ?? d.options[0];
      tab.send({ type: 'intent', intent: { decisionId: d.id, optionId: option?.id ?? '' } });
    } else {
      if (isIdle) {
        isAnswered = true;
        expect(state.goesOn).toBe(true);
        await runInDurableObject(stubOf(code), (_, { storage }) => {
          storage.sql.exec(`UPDATE meta SET json = json_set(json, '$.declineAt.time', 0)`);
        });
        await evictDurableObject(stubOf(code));
      }
      await runDurableObjectAlarm(stubOf(code));
    }
    state = await tab.state((s) => s.version > version);
  }
  expect(isAnswered).toBe(true);
}, 60_000);

test('nobody can take the place of a computer player', async () => {
  const { code, tab } = await against('blue');
  tab.send({ type: 'start' });
  await tab.state((s) => s.status === 'playing');
  const stranger = await Tab.enter(code);
  stranger.send({ type: 'askToRejoin', playerId: 2 });
  expect(await stranger.error()).toMatchObject({ error: 'refused', detail: 'no-such-player' });
});
