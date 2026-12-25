import type { PublicEvent } from '@root/engine';
import { expect, test } from 'vitest';
import { act, decisionOf, namesFor, newGame, publicLog } from '../test/fixtures.ts';
import { changesFor, pointsText, recapFor } from './recap.ts';

/** Ana ends their turn, and Ben moves next to them and ends theirs. */
function twoTurns() {
  let game = act(
    newGame(2, (s) => {
      s.board.c5 = { warriors: { 1: 3 }, buildings: [], tokens: [], ruin: null };
    }),
    'end',
  );
  const recap = (you: number) => recapFor(publicLog(game, you), you, [0, 1], namesFor(game));
  expect(recap(0)).toBeNull();
  game = act(game, 'move:c5:c1', 2);
  while (decisionOf(game).seat === 1) game = act(game, 'end');
  return { game, recap };
}

test('tells what the others did, only on your own turn', () => {
  const { recap } = twoTurns();
  expect(recap(0)).toMatchObject({
    toYou: [],
    others: [{ seat: 1, did: [{ text: 'Moved to Fox 1', places: ['c1'] }] }],
  });
  expect(recap(1)).toBeNull();
});

test('before your first turn, only those who had one are named', () => {
  const { game } = twoTurns();
  expect(recapFor(publicLog(game, 0), 0, [0, 1, 2], namesFor(game))?.others.map((o) => o.seat)).toEqual([1]);
});

test('the map marks what changed, until you do something', () => {
  const { game } = twoTurns();
  const changes = (g: typeof game, you: number) => changesFor(publicLog(g, you), you);
  expect([...(changes(game, 0) ?? [])]).toEqual([
    ['c5', [{ seat: 1, kind: 'warrior', name: 'warrior', count: -2 }]],
    ['c1', [{ seat: 1, kind: 'warrior', name: 'warrior', count: 2 }]],
  ]);
  expect(changes(game, 1)).toBeNull();
  const mine = decisionOf(game).options.find((o) => o.action !== 'end');
  expect(changes(act(game, mine?.id ?? '', 1), 0)).toBeNull();
});

test('the map tells wood from warriors, and shows your own first', () => {
  const { game } = twoTurns();
  const placed = (seat: number, kind: 'warrior' | 'token', name: string, count: number) => ({
    type: 'piecesPlaced' as const,
    at: 'c1',
    seat,
    kind,
    name,
    count,
  });
  const [first, ...rest] = publicLog(game, 0);
  if (!first) throw new Error('nothing happened');
  const last = rest.findLastIndex((e) => e.type === 'step' && e.seat === 1);
  const log = [first, ...rest].map((e, i) =>
    i === last + 1 && 'events' in e
      ? { ...e, events: [placed(0, 'token', 'wood', 2), placed(0, 'warrior', 'warrior', 1), ...e.events] }
      : e,
  );
  expect(changesFor(log, 0)?.get('c1')).toEqual([
    { seat: 0, kind: 'warrior', name: 'warrior', count: 1 },
    { seat: 0, kind: 'token', name: 'wood', count: 2 },
    { seat: 1, kind: 'warrior', name: 'warrior', count: 2 },
  ]);
});

test('what was lost is added up by place, and paying a cost is no loss', () => {
  const { game } = twoTurns();
  const names = namesFor(game);
  const removed = (cause: 'battle' | 'cost', count: number) => ({
    type: 'piecesRemoved' as const,
    cause,
    pieces: [{ seat: 0, kind: 'warrior' as const, name: 'warrior', count, at: 'c1', by: 1 }],
  });
  const log = [
    {
      type: 'step' as const,
      version: 1,
      seat: 1,
      events: [
        { type: 'turnStarted' as const, seat: 1, number: 1 },
        { type: 'battleStarted' as const, attacker: 1, defender: 0, at: 'c1' },
        removed('battle', 2),
        removed('battle', 1),
        removed('cost', 4),
        { type: 'itemsChanged' as const, seat: 0, ids: ['i1', 'i2'], damaged: true },
        { type: 'scored' as const, seat: 1, points: 2, reason: 'testing' },
        { type: 'turnStarted' as const, seat: 0, number: 2 },
      ],
    },
  ];
  expect(recapFor(log, 0, [0, 1], names)).toEqual({
    turn: 2,
    isFirst: true,
    toYou: [
      { text: 'You lost 3 warriors in Fox 1.', places: ['c1'] },
      { text: '2 items of yours got damaged.', places: [] },
      { text: `${names.seat(1)} attacked you in Fox 1.`, places: ['c1'] },
    ],
    others: [
      {
        seat: 1,
        points: '+2 points for testing',
        did: [],
        wasIdle: false,
      },
    ],
  });
  const undone = [...log, { type: 'undo' as const, version: 2, seat: 1, toVersion: 0, agreed: true }];
  expect(recapFor(undone, 0, [0, 1], names)).toBeNull();
});

test('says what points were for, and what changed hands', () => {
  const names = namesFor(newGame(3));
  const hand = (seat: number) => ({ zone: 'hand' as const, seat });
  const scored = (points: number, reason: string) => ({ type: 'scored' as const, seat: 1, points, reason });
  const log = [
    {
      type: 'step' as const,
      version: 1,
      seat: 1,
      events: [
        { type: 'turnStarted' as const, seat: 1, number: 1 },
        scored(3, 'roosts'),
        scored(1, 'roosts'),
        scored(-2, 'turmoil'),
        { ...scored(1, 'roosts'), seat: 2 },
        { ...scored(-1, 'turmoil'), seat: 2 },
        { type: 'cardMoved' as const, card: null, from: hand(0), to: hand(1) },
        { type: 'cardMoved' as const, card: null, from: hand(0), to: hand(1) },
        {
          type: 'itemMoved' as const,
          item: { id: 'i', item: 'sword' as const },
          from: { zone: 'seat' as const, seat: 0 },
          to: { zone: 'seat' as const, seat: 1 },
        },
        {
          type: 'itemMoved' as const,
          item: { id: 'j', item: 'sword' as const },
          from: { zone: 'seat' as const, seat: 0 },
          to: { zone: 'seat' as const, seat: 1 },
        },
        { type: 'cardMoved' as const, card: 'ambush-bird-1', from: hand(1), to: hand(2) },
        { type: 'turnStarted' as const, seat: 2, number: 2 },
        // Not on their own turn, so it says nothing about what they did.
        { type: 'cardMoved' as const, card: null, from: hand(1), to: hand(2) },
        { type: 'turnStarted' as const, seat: 0, number: 3 },
      ],
    },
  ];
  const recap = recapFor(log, 0, [0, 1, 2], names);
  const [first, second] = recap?.others ?? [];
  expect(recap?.toYou).toEqual([
    { text: `${names.seat(1)} took 2 cards and 2 swords from you.`, places: [] },
  ]);
  expect(first).toEqual({
    seat: 1,
    points: '+2 points: 4\u00a0for roosts, −2\u00a0for turmoil',
    did: [{ text: `Gave ${names.seat(2)} ${names.card('ambush-bird-1')}`, places: [] }],
    wasIdle: false,
  });
  expect(second).toMatchObject({
    points: '0 points in all: 1\u00a0for roosts, −1\u00a0for turmoil',
    did: [{ text: `Took a card from ${names.seat(1)}` }],
  });
});

test('points in words', () => {
  expect([0, 1, 3, -1].map(pointsText)).toEqual(['no points', '+1 point', '+3 points', '−1 point']);
});

test('the others come in the order of their turns, and what they did to you comes before all', () => {
  const names = namesFor(newGame(3));
  const placed = (kind: 'token' | 'building', name: string) => ({
    type: 'piecesPlaced' as const,
    seat: 2,
    kind,
    name,
    at: 'c1',
    count: 1,
  });
  const fight = (defender: number, at: string) => ({
    type: 'battleStarted' as const,
    attacker: 2,
    defender,
    at,
  });
  const began = (seat: number, number: number) => ({ type: 'turnStarted' as const, seat, number });
  const events = [
    began(2, 1),
    placed('token', 'wood'),
    placed('building', 'sawmill'),
    fight(0, 'c2'),
    fight(1, 'c3'),
    began(0, 2),
    began(1, 3),
  ];
  const recap = recapFor([{ type: 'step', version: 1, seat: 2, events }], 1, [0, 1, 2], names);
  expect(recap?.toYou).toEqual([
    { text: `${names.seat(2)} attacked you in ${names.shortClearing('c3')}.`, places: ['c3'] },
  ]);
  expect(recap?.others.map((o) => [o.seat, o.wasIdle])).toEqual([
    [2, false],
    [0, true],
  ]);
  expect(recap?.others[0]?.did.map((d) => d.text)).toEqual([
    `Attacked ${names.seat(0)} in ${names.shortClearing('c2')}`,
    `Placed a sawmill in ${names.shortClearing('c1')}`,
    `Placed a wood in ${names.shortClearing('c1')}`,
  ]);
});

test('several attacks and losses of one kind take a line each', () => {
  const names = namesFor(newGame(3));
  const lost = (at: string) => ({
    type: 'piecesRemoved' as const,
    cause: 'battle' as const,
    pieces: [{ seat: 0, kind: 'token' as const, name: 'sympathy', count: 1, at, by: 1 }],
  });
  const fight = (attacker: number, at: string) =>
    ({ type: 'battleStarted' as const, attacker, defender: 0, at }) as PublicEvent;
  const events: PublicEvent[] = [
    { type: 'turnStarted', seat: 1, number: 1 },
    fight(1, 'c1'),
    lost('c1'),
    fight(1, 'c5'),
    { type: 'turnStarted', seat: 2, number: 2 },
    fight(2, 'c8'),
    lost('c8'),
    { type: 'turnStarted', seat: 0, number: 3 },
  ];
  const recap = recapFor([{ type: 'step', version: 1, seat: 2, events }], 0, [0, 1, 2], names);
  const [a, b, c] = ['c1', 'c5', 'c8'].map(names.shortClearing);
  expect(recap?.toYou.map((t) => t.text)).toEqual([
    `You lost 2 sympathys in ${a} and ${c}.`,
    `${names.seat(1)} attacked you in ${a} and ${b}, and ${names.seat(2)} in ${c}.`,
  ]);
});

test('what a card or an effect removed names it, and the losses go by kind', () => {
  const names = namesFor(newGame(3));
  const piece = (name: string, at: string, count = 1, by = 1) => ({
    seat: 0,
    kind: name === 'warrior' ? ('warrior' as const) : ('building' as const),
    name,
    count,
    at,
    by,
  });
  const removed = (cause: 'battle' | 'effect', ...pieces: ReturnType<typeof piece>[]) => ({
    type: 'piecesRemoved' as const,
    cause,
    pieces,
  });
  const card = 'favor-of-the-mice-mouse-1';
  const events: PublicEvent[] = [
    { type: 'turnStarted', seat: 1, number: 1 },
    removed('battle', piece('warrior', 'c1'), piece('garden', 'c5'), piece('warrior', 'c5', 2)),
    removed('battle', piece('warrior', 'c8')),
    { type: 'cardCrafted', seat: 1, card },
    removed('effect', piece('warrior', 'c1', 3), piece('warrior', 'c5')),
    { type: 'turnStarted', seat: 2, number: 2 },
    removed('effect', piece('warrior', 'c1', 1, 2)),
    { type: 'named', seat: 2, name: 'Strike' },
    removed('effect', piece('warrior', 'c5', 1, 2)),
    { type: 'battleStarted', attacker: 2, defender: 1, at: 'c1' },
    { type: 'battleStarted', attacker: 2, defender: 1, at: 'c5' },
    { type: 'turnStarted', seat: 0, number: 3 },
  ];
  const recap = recapFor([{ type: 'step', version: 1, seat: 2, events }], 0, [0, 1, 2], names);
  const [a, b, c] = ['c1', 'c5', 'c8'].map(names.shortClearing);
  expect(recap?.toYou.map((t) => t.text)).toEqual([
    `${names.seat(1)}'s ${names.card(card)} cost you 4 warriors in ${a} and ${b}.`,
    `${names.seat(2)} removed pieces of yours: 1 warrior in ${a}.`,
    `${names.seat(2)}'s Strike cost you 1 warrior in ${b}.`,
    `You lost a garden in ${b} and 4 warriors in ${a}, ${b}, and ${c}.`,
  ]);
  expect(recap?.others[1]?.did.map((d) => d.text)).toEqual([`Attacked ${names.seat(1)} in ${a} and ${b}`]);
});

test('attacks on several players stand in one line', () => {
  const names = namesFor(newGame(3));
  const fight = (defender: number, at: string) =>
    ({ type: 'battleStarted', attacker: 1, defender, at }) as PublicEvent;
  const events: PublicEvent[] = [
    { type: 'turnStarted', seat: 1, number: 1 },
    fight(2, 'c1'),
    fight(3, 'c5'),
    { type: 'turnStarted', seat: 0, number: 2 },
  ];
  const recap = recapFor([{ type: 'step', version: 1, seat: 1, events }], 0, [0, 1], names);
  const [a, b] = ['c1', 'c5'].map(names.shortClearing);
  expect(recap?.others[0]?.did).toEqual([
    { text: `Attacked ${names.seat(2)} in ${a}, and ${names.seat(3)} in ${b}`, places: ['c1', 'c5'] },
  ]);
});
