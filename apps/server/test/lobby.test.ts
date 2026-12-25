import { evictDurableObject, runInDurableObject } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { ROOM_CODE_ALPHABET } from '@root/protocol';
import { expect, test, vi } from 'vitest';
import worker from '../src/index.ts';
import { createRoom, get, joinRoom, post, slowHashing, startGame, stubOf, Tab } from './helpers.ts';

const missing = 'BBBBBB';
const upgrade = { Upgrade: 'websocket' };

test('a new room has a readable code and nobody in it', async () => {
  const code = await createRoom();
  expect(code).toMatch(new RegExp(`^[${ROOM_CODE_ALPHABET}]{6}$`));
  const tab = await Tab.enter(code.toLowerCase());
  expect(tab.latest).toMatchObject({
    code,
    status: 'lobby',
    readOnly: false,
    players: [],
    you: null,
    view: null,
    version: 0,
  });
});

test('a missing file is not found, instead of the page', async () => {
  expect((await get('/assets/index-old.js')).status).toBe(404);
  expect((await get('/art/cards/nothing.webp')).status).toBe(404);
});

test('a code that is taken is not handed out again', async () => {
  const code = await createRoom();
  await joinRoom(code, 'Ann');
  expect(await stubOf(code).create(code)).toBe(false);
  expect((await Tab.enter(code)).latest.players).toHaveLength(1);
});

test('only an explicit join takes a place, and others see it at once', async () => {
  const code = await createRoom();
  const watcher = await Tab.enter(code);
  expect((await get(`/api/rooms/${code}/players`)).status).toBe(405);
  expect((await get(`/api/rooms/${code}/ws`)).status).toBe(426);
  const { playerId, token } = await joinRoom(code, '  Ann  ');
  expect(token).toMatch(/^[0-9a-f]{48}$/);
  const { players } = await watcher.state((s) => s.players.length > 0);
  expect(players).toEqual([{ id: playerId, name: 'Ann', seat: null, faction: null, connected: false }]);
});

test('only a hash of the token is stored', async () => {
  const code = await createRoom();
  const { token } = await joinRoom(code, 'Ann');
  const saved = await runInDurableObject(stubOf(code), (_, { storage }) =>
    JSON.stringify(storage.sql.exec('SELECT * FROM meta').toArray()),
  );
  expect(saved).toContain('tokenHash');
  expect(saved).not.toContain(token);
});

test('an unknown room is refused everywhere and leaves nothing behind', async () => {
  for (const reply of [
    await post(`/api/rooms/${missing}/players`, { name: 'Ann' }),
    await get(`/api/rooms/${missing}/ws`, upgrade),
    await get(`/api/rooms/${missing}/ws`),
    await get('/api/rooms/not-a-code/ws', upgrade),
  ]) {
    expect(reply.status).toBe(404);
    expect(await reply.json()).toEqual({ error: 'no-such-room' });
  }
  await runInDurableObject(stubOf(missing), async (_, { storage }) => {
    expect(storage.sql.exec('SELECT name FROM sqlite_master').toArray()).toEqual([]);
    expect(await storage.getAlarm()).toBeNull();
  });
});

test('a seventh player is turned away', async () => {
  const code = await createRoom();
  for (const name of ['A', 'B', 'C', 'D', 'E', 'F']) await joinRoom(code, name);
  const reply = await post(`/api/rooms/${code}/players`, { name: 'G' });
  expect(reply.status).toBe(409);
  expect(await reply.json()).toEqual({ error: 'room-full' });
});

test('seven people joining at the same moment still get six places', async () => {
  using _slow = slowHashing();
  const code = await createRoom();
  const replies = await Promise.all(['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((name) => joinRoom(code, name)));
  expect(replies.filter((r) => 'token' in r).map((r) => r.playerId)).toEqual([1, 2, 3, 4, 5, 6]);
});

test('nobody can join, or start again, after the start', async () => {
  const { code, seats } = await startGame();
  const reply = await post(`/api/rooms/${code}/players`, { name: 'Late' });
  expect(reply.status).toBe(409);
  expect(await reply.json()).toEqual({ error: 'already-started' });
  seats[1]?.send({ type: 'start' });
  expect(await seats[1]?.error()).toMatchObject({ error: 'already-started' });
});

test('starting takes two players with a faction, and one of them has to press the button', async () => {
  const code = await createRoom();
  const ann = await Tab.enter(code, (await joinRoom(code, 'Ann')).token);
  ann.chooseFaction('orange');
  ann.send({ type: 'start' });
  expect(await ann.error()).toMatchObject({ error: 'not-enough-players' });
  ann.send({ type: 'undo', expectedVersion: 0, mode: 'free' });
  expect(await ann.error()).toMatchObject({ error: 'not-started' });
  const bob = await Tab.enter(code, (await joinRoom(code, 'Bob')).token);
  ann.send({ type: 'start' });
  expect(await ann.error()).toMatchObject({ error: 'refused', detail: 'faction-missing' });
  bob.chooseFaction('blue');
  await ann.state((s) => s.players.every((p) => p.faction !== null));
  const spectator = await Tab.enter(code);
  spectator.send({ type: 'start' });
  expect(await spectator.error()).toMatchObject({ error: 'not-a-player' });
  ann.send({ type: 'start' });
  const { players } = await ann.state((s) => s.status === 'playing');
  expect(players.map((p) => p.seat).sort()).toEqual([0, 1]);
});

test('each faction is played by one player, who can change it until the start', async () => {
  const code = await createRoom();
  const ann = await Tab.enter(code, (await joinRoom(code, 'Ann')).token);
  const bob = await Tab.enter(code, (await joinRoom(code, 'Bob')).token);
  const watcher = await Tab.enter(code);
  const chosen = (...factions: (string | null)[]) =>
    watcher.state((s) => s.players.map((p) => p.faction).join() === factions.join());

  ann.chooseFaction('marquise');
  await chosen('marquise', null);
  bob.chooseFaction('marquise');
  expect(await bob.error()).toMatchObject({ error: 'refused', detail: 'faction-taken' });
  bob.chooseFaction('lizards');
  expect(await bob.error()).toMatchObject({ error: 'refused', detail: 'no-such-faction' });
  watcher.chooseFaction('eyrie');
  expect(await watcher.error()).toMatchObject({ error: 'not-a-player' });

  ann.chooseFaction('orange');
  await chosen('orange', null);
  bob.chooseFaction('marquise');
  await chosen('orange', 'marquise');
  bob.chooseFaction(null);
  await chosen('orange', null);
  bob.chooseFaction('blue');
  await chosen('orange', 'blue');

  ann.send({ type: 'start' });
  const { players, view } = await bob.state((s) => s.status === 'playing');
  for (const { faction, seat } of players) expect(view?.seats[seat ?? -1]?.faction).toBe(faction);
  ann.chooseFaction('green');
  expect(await ann.error()).toMatchObject({ error: 'already-started' });
});

test('law 5.1.1: seats are shuffled', async () => {
  const firstSeats = new Set<number>();
  for (let i = 0; i < 40 && firstSeats.size < 2; i++) {
    const { spectator } = await startGame();
    firstSeats.add(spectator.latest.players.find((p) => p.seat === 0)?.id ?? 0);
  }
  expect(firstSeats).toEqual(new Set([1, 2])); // fails by bad luck once in 5 * 10^11 runs
});

test.each([
  ['no name', {}],
  ['a blank name', { name: '   ' }],
  ['a long name', { name: 'x'.repeat(21) }],
  ['not JSON', '{"name":'],
  ['nothing', ''],
  ['too much', { name: 'Ann', padding: 'x'.repeat(2000) }],
])('joining with %s is refused', async (_, body) => {
  const code = await createRoom();
  const reply = await post(`/api/rooms/${code}/players`, body);
  expect(reply.status).toBe(400);
  expect(await reply.json()).toMatchObject({ error: 'bad-message' });
  expect((await Tab.enter(code)).latest.players).toEqual([]);
});

test('other sites cannot use a player browser', async () => {
  const code = await createRoom();
  for (const Origin of [
    'https://evil.test',
    'null',
    'https://root.test.evil.test',
    'http://localhost:5173',
  ]) {
    expect((await post('/api/rooms', {}, { Origin })).status).toBe(403);
    expect((await post(`/api/rooms/${code}/players`, { name: 'Eve' }, { Origin })).status).toBe(403);
    expect((await get(`/api/rooms/${code}/ws`, { ...upgrade, Origin })).status).toBe(403);
  }
  const Origin = 'https://root.test';
  expect((await post(`/api/rooms/${code}/players`, { name: 'Ann' }, { Origin })).status).toBe(201);
  const own = await Tab.open(code, { Origin });
  own.send({ type: 'hello' });
  expect((await own.state()).players).toHaveLength(1);
});

test('one address cannot create rooms without end', async () => {
  const limit = vi.spyOn(env.CREATE_LIMIT, 'limit');
  const from = { 'CF-Connecting-IP': 'greedy' };
  let last = 201;
  for (let i = 0; i < 60 && last === 201; i++) last = (await post('/api/rooms', {}, from)).status;
  limit.mockRestore();
  expect(last).toBe(429);
});

test('one address cannot connect without end, but a household can', async () => {
  const from = { 'CF-Connecting-IP': 'busy' };
  const path = `/api/rooms/${missing}`;
  const statuses: number[] = [];
  for (let i = 0; i < 300 && statuses.at(-1) !== 429; i++) {
    statuses.push((await get(`${path}/ws`, { ...upgrade, ...from })).status);
  }
  expect(statuses.length).toBeGreaterThan(100);
  const reply = await post(`${path}/players`, { name: 'Ann' }, from);
  expect(reply.status).toBe(429);
  expect(await reply.json()).toEqual({ error: 'too-many-requests' });
  expect((await get(`${path}/ws`, upgrade)).status).toBe(404); // other addresses are not affected
});

test('before the start you can leave, and remove only players who are away', async () => {
  const code = await createRoom();
  const [ann, bob, cat] = [
    await joinRoom(code, 'Ann'),
    await joinRoom(code, 'Bob'),
    await joinRoom(code, 'Cat'),
  ];
  const annTab = await Tab.enter(code, ann.token);
  const bobTab = await Tab.enter(code, bob.token);
  const watcher = await Tab.enter(code);

  bobTab.send({ type: 'removePlayer', playerId: ann.playerId });
  expect((await bobTab.error()).error).toBe('refused'); // Ann is here
  watcher.send({ type: 'removePlayer', playerId: cat.playerId });
  expect((await watcher.error()).error).toBe('not-a-player');
  bobTab.send({ type: 'removePlayer', playerId: cat.playerId });
  await annTab.state((s) => s.players.length === 2);

  bobTab.send({ type: 'removePlayer', playerId: bob.playerId });
  await bobTab.state((s) => s.you === null);
  const back = await Tab.open(code);
  back.send({ type: 'hello', token: cat.token });
  expect((await back.error()).error).toBe('bad-token');
});

test('a player who left has no say over whoever joins next', async () => {
  const code = await createRoom();
  const ann = await joinRoom(code, 'Ann');
  const bob = await joinRoom(code, 'Bob');
  const oldTab = await Tab.enter(code, bob.token);
  oldTab.send({ type: 'removePlayer', playerId: bob.playerId });
  await oldTab.state((s) => s.you === null);
  const cat = await joinRoom(code, 'Cat');
  expect([ann.playerId, bob.playerId]).not.toContain(cat.playerId);
  expect((await oldTab.state((s) => s.players.length === 2)).you).toBeNull();
  oldTab.send({ type: 'start' });
  expect((await oldTab.error()).error).toBe('not-a-player');
});

test('nobody can be removed once the game has started', async () => {
  const code = await createRoom();
  const ann = await joinRoom(code, 'Ann');
  const bob = await joinRoom(code, 'Bob');
  const tab = await Tab.enter(code, ann.token);
  const bobTab = await Tab.enter(code, bob.token);
  tab.chooseFaction('orange');
  bobTab.chooseFaction('blue');
  await tab.state((s) => s.players.every((p) => p.faction !== null));
  tab.send({ type: 'start' });
  await tab.state((s) => s.status === 'playing');
  tab.send({ type: 'removePlayer', playerId: bob.playerId });
  expect((await tab.error()).error).toBe('already-started');
});

test('any player can choose the map and the deck, which are kept and played with', async () => {
  const code = await createRoom();
  const watcher = await Tab.enter(code);
  expect(watcher.latest.map).toBe('autumn');
  const tabs: Tab[] = [];
  for (const [name, faction] of [
    ['Ann', 'marquise'],
    ['Bob', 'eyrie'],
  ] as const) {
    const tab = await Tab.enter(code, (await joinRoom(code, name)).token);
    tab.send({ type: 'chooseFaction', faction });
    tabs.push(tab);
  }
  const [ann, bob] = tabs as [Tab, Tab];
  bob.send({ type: 'chooseMap', map: 'atlantis' });
  expect(await bob.error()).toMatchObject({ detail: 'no-such-map' });
  watcher.send({ type: 'chooseMap', map: 'winter' });
  expect(await watcher.error()).toMatchObject({ error: 'not-a-player' });
  bob.send({ type: 'chooseMap', map: 'marsh' });
  expect(await bob.error()).toMatchObject({ detail: 'not-in-boxes' });
  bob.send({ type: 'chooseBoxes', boxes: ['homeland'] });
  bob.send({ type: 'chooseMap', map: 'marsh' });
  await watcher.state((s) => s.map === 'marsh');
  bob.send({ type: 'chooseDeck', deck: 'tarot' });
  expect(await bob.error()).toMatchObject({ detail: 'no-such-deck' });
  bob.send({ type: 'chooseDeck', deck: 'exiles' });
  await watcher.state((s) => s.deckId === 'exiles');
  bob.send({ type: 'chooseLandmarks', count: 1, from: ['tower', 'atlantis'] });
  expect(await bob.error()).toMatchObject({ detail: 'no-such-landmarks' });
  bob.send({ type: 'chooseLandmarks', count: 2, from: ['tower'] });
  expect(await bob.error()).toMatchObject({ detail: 'no-such-landmarks' });
  const landmarks = { count: 1, from: ['ferry', 'rabbittown'] } as const;
  bob.send({ type: 'chooseLandmarks', count: 1, from: ['rabbittown', 'ferry'] });
  await watcher.state((s) => s.landmarks?.count === 1);
  bob.send({ type: 'chooseHirelings', from: ['patrol', 'band', 'atlantis'] });
  expect(await bob.error()).toMatchObject({ detail: 'no-such-hirelings' });
  bob.send({ type: 'chooseHirelings', from: ['patrol', 'band'] });
  expect(await bob.error()).toMatchObject({ detail: 'no-such-hirelings' });
  const hirelings = ['dynasty', 'spies', 'band', 'protector'];
  bob.send({ type: 'chooseHirelings', from: hirelings.toReversed() });
  await watcher.state((s) => s.hirelings?.length === 4);
  await evictDurableObject(stubOf(code));
  expect((await Tab.enter(code)).latest).toMatchObject({
    map: 'marsh',
    deckId: 'exiles',
    landmarks,
    hirelings,
  });

  await ann.state((s) => s.players.every((p) => p.faction !== null));
  ann.send({ type: 'start' });
  const {
    view,
    map,
    deckId,
    landmarks: dealt,
    hirelings: hired,
  } = await ann.state((s) => s.status === 'playing');
  expect([map, deckId, dealt, hired]).toEqual(['marsh', 'exiles', landmarks, hirelings]);
  expect(view?.hirelings).toHaveLength(3);
  expect(view).toMatchObject({
    mapId: 'marsh',
    terrain: { flooded: [expect.any(String), expect.any(String), expect.any(String)] },
  });
  ann.send({ type: 'chooseMap', map: 'winter' });
  expect(await ann.error()).toMatchObject({ error: 'already-started' });
});

const DRAFTED = ['marquise', 'eyrie', 'alliance', 'vagabond', 'cult', 'duchy'];

test('factions are drafted after the start if the table chose so (Law 19.8)', async () => {
  const code = await createRoom();
  const watcher = await Tab.enter(code);
  const ann = await Tab.enter(code, (await joinRoom(code, 'Ann')).token);
  const bob = await Tab.enter(code, (await joinRoom(code, 'Bob')).token);
  ann.send({ type: 'chooseBoxes', boxes: null });
  ann.chooseFaction('marquise');
  bob.send({ type: 'addComputer', faction: 'eyrie' });
  await watcher.state((s) => s.players.filter((p) => p.faction).length === 2);

  bob.send({ type: 'chooseSetup', advanced: { from: ['vagabond', 'knaves'] } });
  expect(await bob.error()).toMatchObject({ detail: 'no-such-draft' });
  // Without the first Vagabond, there is no second (Law 9.7).
  bob.send({ type: 'chooseSetup', advanced: { from: ['marquise', 'eyrie', 'vagabond-2'] } });
  expect(await bob.error()).toMatchObject({ detail: 'no-such-draft' });
  bob.send({ type: 'chooseSetup', advanced: { from: ['marquise', 'atlantis'] } });
  expect(await bob.error()).toMatchObject({ detail: 'no-such-draft' });
  bob.send({ type: 'chooseSetup', advanced: { from: ['marquise', 'alliance'] } });
  await ann.state((s) => s.advanced?.from?.length === 2 && s.players.every((p) => p.faction === null));
  ann.chooseFaction('eyrie');
  expect(await ann.error()).toMatchObject({ detail: 'factions-drafted' });
  ann.send({ type: 'start' });
  expect(await ann.error()).toMatchObject({ detail: 'draft-too-few' });

  bob.send({ type: 'chooseSetup', advanced: { from: DRAFTED } });
  await ann.state((s) => s.advanced?.from?.length === DRAFTED.length);
  bob.send({ type: 'addComputer', faction: null });
  await ann.state((s) => s.players.length === 4);
  await evictDurableObject(stubOf(code));
  expect((await Tab.enter(code)).latest.advanced).toEqual({ from: DRAFTED });

  const again = await Tab.enter(code);
  ann.send({ type: 'start' });
  const { players, view, advanced } = await again.state((s) => s.status === 'playing');
  expect(players.map((p) => p.faction)).toEqual([null, null, null, null]);
  expect(advanced).toEqual({ from: DRAFTED });
  expect(view?.draft).toHaveLength(5);
});

test('without the draft again, bots have factions, and people choose', async () => {
  const code = await createRoom();
  const ann = await Tab.enter(code, (await joinRoom(code, 'Ann')).token);
  ann.send({ type: 'chooseBoxes', boxes: null });
  ann.send({ type: 'chooseSetup', advanced: { from: DRAFTED } });
  await ann.state((s) => s.advanced !== undefined);
  ann.send({ type: 'addComputer', faction: null });
  await ann.state((s) => s.players.length === 2);
  ann.send({ type: 'chooseSetup', advanced: { from: null } });
  const { players } = await ann.state((s) => s.advanced?.from === null);
  expect(players.map((p) => p.faction)).toEqual([null, 'marquise']);
  ann.send({ type: 'chooseSetup', advanced: null });
  await ann.state((s) => s.advanced === undefined);
  ann.send({ type: 'addComputer', faction: null });
  expect(await ann.error()).toMatchObject({ detail: 'no-such-faction' });
});

test('a table plays with the base game and the expansions it chooses, or with everything', async () => {
  const code = await createRoom();
  const watcher = await Tab.enter(code);
  const ann = await Tab.enter(code, (await joinRoom(code, 'Ann')).token);
  const refused = async (detail: string) =>
    expect(await ann.error()).toMatchObject({ error: 'refused', detail });
  expect(ann.latest.boxes).toEqual([]);
  ann.chooseFaction('duchy');
  await refused('not-in-boxes');
  ann.send({ type: 'addComputer', faction: 'clockwork-duchy' });
  await refused('not-in-boxes');
  ann.send({ type: 'chooseBoxes', boxes: ['atlantis'] });
  await refused('no-such-box');
  watcher.send({ type: 'chooseBoxes', boxes: null });
  expect(await watcher.error()).toMatchObject({ error: 'not-a-player' });

  // In the order in which they came out, whatever is clicked first.
  ann.send({ type: 'chooseBoxes', boxes: ['homeland', 'underworld'] });
  await watcher.state((s) => s.boxes?.join() === 'underworld,homeland');
  ann.chooseFaction('duchy');
  ann.send({ type: 'addComputer', faction: 'diaspora' });
  ann.send({ type: 'addComputer', faction: 'clockwork-corvid' });
  ann.send({ type: 'addComputer', faction: 'eyrie' });
  ann.send({ type: 'chooseMap', map: 'lake' });
  await watcher.state((s) => s.map === 'lake' && s.players.length === 4);
  await evictDurableObject(stubOf(code));
  const later = await Tab.enter(code);
  expect(later.latest.boxes).toEqual(['underworld', 'homeland']);

  // Without the box, people choose again, bots play something else, and the map goes back too.
  ann.send({ type: 'chooseBoxes', boxes: [] });
  const { players, map } = await later.state((s) => s.boxes?.length === 0);
  expect(players.map((p) => p.faction)).toEqual([null, 'marquise', 'eyrie']);
  expect(map).toBe('autumn');

  ann.send({ type: 'chooseSetup', advanced: { from: ['marquise', 'duchy'] } });
  await refused('not-in-boxes');
  ann.send({ type: 'chooseSetup', advanced: { from: ['marquise', 'eyrie', 'alliance'] } });
  ann.send({ type: 'chooseBoxes', boxes: ['underworld'] });
  const { advanced } = await later.state((s) => s.boxes?.length === 1);
  expect(advanced?.from).toEqual(expect.arrayContaining(['marquise', 'duchy', 'corvid']));
  expect(advanced?.from).not.toContain('knaves');
});

test('two people can change different boxes at the same moment', async () => {
  const code = await createRoom();
  const ann = await Tab.enter(code, (await joinRoom(code, 'Ann')).token);
  const bob = await Tab.enter(code, (await joinRoom(code, 'Bob')).token);
  ann.send({ type: 'chooseBox', box: 'riverfolk', isIn: true });
  bob.send({ type: 'chooseBox', box: 'marauder', isIn: true });
  await ann.state((s) => s.boxes?.join() === 'riverfolk,marauder');
  bob.send({ type: 'chooseBox', box: 'riverfolk', isIn: false });
  await ann.state((s) => s.boxes?.join() === 'marauder');
  bob.send({ type: 'chooseBox', box: 'atlantis', isIn: true });
  expect(await bob.error()).toMatchObject({ detail: 'no-such-box' });
  // Whoever still sees the boxes doesn't bring them back.
  ann.send({ type: 'chooseBoxes', boxes: null });
  await ann.state((s) => s.boxes === null);
  bob.send({ type: 'chooseBox', box: 'homeland', isIn: true });
  bob.send({ type: 'chooseMap', map: 'winter' });
  expect((await bob.state((s) => s.map === 'winter')).boxes).toBeNull();
});

test('a room is made elsewhere if the first one cannot be reached', async () => {
  let tries = 0;
  const reach = (failures: number) => ({
    CREATE_LIMIT: { limit: async () => ({ success: true }) },
    ROOMS: {
      getByName: () => ({
        create: async () => {
          if (tries++ < failures) throw new Error('out of reach');
          return true;
        },
      }),
    },
  });
  const ask = (failures: number) =>
    worker.fetch(
      new Request('https://root.test/api/rooms', { method: 'POST' }) as never,
      reach(failures) as unknown as Env,
    );
  expect((await ask(1)).status).toBe(201);
  tries = 0;
  expect((await ask(99)).status).toBe(500);
});
