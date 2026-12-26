import {
  answerUndo,
  type HirelingView,
  logRejoin,
  type PlayerView,
  type PublicEvent,
  requestUndo,
  type Session,
} from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { describe, expect, test } from 'vitest';
import { act, namesFor, newGame, publicLog, realGame } from '../test/fixtures.ts';
import { lastDeed } from './lastDeed.ts';
import {
  foldRepeats,
  groupLog,
  isNewToTheTable,
  type LogGroup,
  markOf,
  sinceLastTurn,
  spliceLog,
  undoneVersions,
  wouldUndo,
} from './log.ts';
import { sentence, sentences } from './sentence.ts';

const flotilla = { seat: 1, id: 'flotilla' } as HirelingView;
const names = namesFor(newGame(3));
const say = (e: PublicEvent) => sentence(e, names);
const texts = (s: Session, viewer: number | null = null) =>
  groupLog(publicLog(s, viewer), namesFor(s)).map((g) => g.lines.map((l) => l.text));

function undo(s: Session, seat: number, others: number[]): Session {
  let r = requestUndo(s, seat, 0, [9, 9, 9, 9]);
  for (const other of others) {
    if (r.ok) r = answerUndo(r.session, other, r.session.undo?.id ?? -1, true, 0, [9, 9, 9, 9]);
  }
  if (!r.ok) throw new Error(r.error);
  return r.session;
}

test('beside what a hireling did stands the hireling, and beside the rest whoever did it', () => {
  const table = { seats: [{ seat: 0, faction: 'eyrie' }] as PlayerView['seats'], hirelings: [flotilla] };
  expect(markOf({ seat: 0, by: 1 }, table)).toBe('flotilla');
  expect(markOf({ seat: 0, by: 0 }, table)).toBe('eyrie');
  expect(markOf({ seat: 0 }, table)).toBe('eyrie');
});

describe('sentences', () => {
  test('a hidden card is just a card', () => {
    expect(
      say({ type: 'cardMoved', card: null, from: { zone: 'deck' }, to: { zone: 'hand', seat: 1 } }),
    ).toBe('Ben drew a card.');
    expect(
      say({ type: 'cardMoved', card: null, from: { zone: 'hand', seat: 1 }, to: { zone: 'hand', seat: 2 } }),
    ).toBe('Ben gave Cat a card.');
  });
  test('a ruin that stays says why, and one that is seen says no more than that', () => {
    expect(say({ type: 'ruinKept', seat: 1, at: 'c6' })).toBe(
      'Ben took nothing, because they already have that item from another ruin. The ruin in Fox 6 (centre left) stays.',
    );
    expect(say({ type: 'ruinSeen', seat: 1, at: 'c6', items: null })).toBe(
      'Ben looked under the ruin in Fox 6 (centre left).',
    );
  });
  test('a robbery by the Brigand says with which item, and from whom', () => {
    const event = { type: 'robs', by: 1, item: 'bag', from: 2 };
    expect(say({ type: 'faction', faction: 'brigand', seat: 0, event } as PublicEvent)).toMatch(
      /: Ben exhausted a bag to take a random card from Cat\.$/,
    );
  });
  test('your own card is named', () => {
    const e = {
      type: 'cardMoved',
      card: 'anvil-fox-1',
      from: { zone: 'deck' },
      to: { zone: 'hand', seat: 0 },
    };
    expect(say(e as PublicEvent)).toBe('Ana drew Anvil (Fox). Only you see which.');
  });
  test('dice explain limits and extra hits', () => {
    expect(
      say({
        type: 'diceRolled',
        attacker: 0,
        defender: 1,
        dice: [1, 3],
        hits: { attacker: { rolled: 3, capped: 2, extra: 1 }, defender: { rolled: 1, capped: 1, extra: 0 } },
      }),
    ).toBe(
      'Dice: 3 and 1. Ana attacks for 3 hits (only 2 of the 3 rolled, limited by warriors there; includes 1 extra). Ben defends for 1 hit.',
    );
  });
  test('an extra hit says that the defender could not fight back', () => {
    const hits = {
      attacker: { rolled: 1, capped: 1, extra: 1 },
      defender: { rolled: 0, capped: 0, extra: 0 },
    };
    expect(
      say({ type: 'diceRolled', attacker: 0, defender: 1, dice: [1, 0], hits, defenseless: true }),
    ).toContain('Ana attacks for 2 hits (includes 1 extra, because Ben is defenseless).');
  });
  test('moving someone else’s warriors says whose they are', () => {
    expect(
      say({
        type: 'piecesMoved',
        actor: 0,
        from: { at: 'clearing', clearing: 'c1' },
        to: { at: 'clearing', clearing: 'c4' },
        pieces: [{ seat: 1, kind: 'warrior', count: 1 }],
      }),
    ).toBe("Ana moved 1 of Ben's warriors from Fox 1 (top left) to Rabbit 4 (upper middle).");
  });
  test('winners are joined', () => {
    expect(say({ type: 'gameWon', winners: [0, 2] })).toBe('Ana and Cat won the game!');
  });
});

describe('a real game', () => {
  const game = realGame();
  test('setup is told in a few sentences', () => {
    expect(texts(game).slice(0, 4)).toEqual([
      ['Setup'],
      ['Ana placed the keep in Fox 1.', 'Ana placed 1 warrior in each of 11 clearings.'],
      ['Ana placed a sawmill in Fox 1.'],
      ['Ana placed a workshop in Mouse 5.'],
    ]);
  });
  test('each faction has words for what only it does', () => {
    expect(texts(game).flat()).toContain('Ben chose the Despot as their leader.');
  });
  test('losses at one moment are one sentence for each player', () => {
    const piece = { seat: 0, by: 0, at: 'c1' };
    const wood = { ...piece, kind: 'token', name: 'wood' } as const;
    const names = namesFor(game);
    const tell = (
      cause: 'cost' | 'battle',
      pieces: Extract<PublicEvent, { type: 'piecesRemoved' }>['pieces'],
    ) => sentence({ type: 'piecesRemoved', cause, pieces }, names);
    expect(
      tell('cost', [
        { ...wood, count: 2 },
        { ...wood, count: 1, at: 'c5' },
      ]),
    ).toBe('Ana spent 2 wood from Fox 1 (top left) and 1 wood from Mouse 5 (left).');
    expect(
      tell('battle', [
        { ...piece, kind: 'warrior', name: 'warrior', count: 1 },
        { ...piece, kind: 'building', name: 'sawmill', count: 1 },
      ]),
    ).toBe('Ana lost 1 warrior and a sawmill in Fox 1 (top left).');
    const each = { ...wood, count: 1 };
    expect(tell('cost', [each, { ...each, at: 'c5' }])).toBe(
      'Ana spent 2 wood from Fox 1 (top left) and Mouse 5 (left).',
    );
  });
});

const ambushed = newGame(2, (s) => {
  s.hands = [['anvil-fox-1'], ['ambush-fox-1']];
  s.board.c6 = { warriors: { 0: 4, 1: 4 }, buildings: [], tokens: [], ruin: null };
});

describe('reasons', () => {
  const fox = {
    type: 'cardMoved',
    card: 'anvil-fox-1',
    from: { zone: 'hand', seat: 0 },
    to: { zone: 'discard' },
  };
  const mouse = { ...fox, card: 'ambush-mouse-1' };
  const wood = (cause: string) => ({
    type: 'piecesRemoved',
    cause,
    pieces: [{ seat: 0, kind: 'token', name: 'wood', count: 1, at: 'c1', by: 0 }],
  });
  const placed = { type: 'piecesPlaced', seat: 0, kind: 'building', name: 'sawmill', count: 1, at: 'c1' };
  const told = (...events: object[]) => sentences(events as PublicEvent[], names).map((l) => l.text);

  test('the name of an action goes in front of its first sentence only', () => {
    expect(told({ type: 'named', seat: 0, name: 'Overwork' }, fox, placed)).toEqual([
      'Overwork: Ana discarded Anvil (Fox).',
      'Ana placed a sawmill in Fox 1.',
    ]);
  });
  test('cards discarded together are one sentence', () => {
    expect(told(fox, mouse)).toEqual(['Ana discarded Anvil (Fox) and Ambush! (Mouse).']);
  });
  test('what was paid comes after what it paid for, but a loss stays where it is', () => {
    expect(told(wood('cost'), placed)).toEqual([
      'Ana placed a sawmill in Fox 1.',
      expect.stringMatching(/^Ana spent .*wood from Fox 1\.$/),
    ]);
    expect(told(wood('effect'), placed)[0]).toMatch(/^Ana lost/);
  });
  test('warriors placed one after the other in the same clearing are counted together', () => {
    const one = { type: 'piecesPlaced', seat: 0, kind: 'warrior', count: 1, at: 'c1' };
    expect(told(one, one)).toEqual(['Ana placed 2 warriors in Fox 1.']);
    expect(told(one, one, { ...one, at: 'c6' })).toEqual([
      'Ana placed 1 warrior in Fox 1 (2 times) and Fox 6.',
    ]);
  });
});

describe('grouping', () => {
  test('a battle and its answers make one group', () => {
    const s = act(act(act(ambushed, 'battle:c6:1'), 'ambush:ambush-fox-1'), 'decline');
    const battle = texts(s).at(-1);
    expect(battle?.slice(0, 4)).toEqual([
      'Ana attacked Ben in Fox 6.',
      'Ben ambushed with Ambush! (Fox).',
      'Ana did not foil the ambush.',
      'Ana lost 2 warriors in Fox 6.',
    ]);
  });
  test('what follows a battle starts a new group', () => {
    const s = act(act(act(ambushed, 'battle:c6:1'), 'decline'), 'recruit');
    expect(texts(s).at(-1)).toEqual(['Ana placed 1 warrior in Fox 1.']);
  });
  test('turns get a heading', () => {
    expect(texts(act(newGame(2), 'end'))).toEqual([['Setup'], ['Turn 2: Ben']]);
  });
  test('rejoining during a battle gets a line of its own, and the battle goes on below it', () => {
    const s = act(logRejoin(act(ambushed, 'battle:c6:1'), 1, 0), 'ambush:ambush-fox-1');
    expect(texts(s).slice(-3)).toEqual([
      ['Ana attacked Ben in Fox 6.'],
      ['Ben rejoined on a new device, confirmed by Ana.'],
      ['Ben ambushed with Ambush! (Fox).'],
    ]);
  });
  test('undone actions stay, marked', () => {
    const s = undo(act(act(newGame(2), 'recruit'), 'draw'), 0, [1]);
    const groups = groupLog(publicLog(s, 1), namesFor(s));
    expect(groups.map((g) => [g.kind, g.lines[0]?.undone])).toEqual([
      ['turn', false],
      ['action', false],
      ['action', true],
      ['undo', false],
    ]);
  });
  test('an action after an undo is not marked as undone', () => {
    const s = act(undo(act(newGame(2), 'recruit'), 0, []), 'draw');
    expect(undoneVersions(publicLog(s, null))).toEqual(new Set([1]));
  });
});

describe('what an undo would take back', () => {
  const would = (s: Session, seat: number) => wouldUndo(publicLog(s, null), seat, namesFor(s));
  test('is your latest action, even after someone else acted', () => {
    const one = act(newGame(2), 'recruit');
    expect(would(one, 0)).toEqual({ did: 'Ana placed 1 warrior in Fox 1.', isLast: true });
    expect(would(one, 1)).toBeNull();
    const s = act(act(act(ambushed, 'recruit'), 'battle:c6:1'), 'decline');
    expect(would(s, 0)).toEqual({ did: 'Ana attacked Ben in Fox 6.', isLast: false });
  });
  test('is the one before, once the latest was taken back', () => {
    const s = undo(act(act(newGame(2), 'recruit'), 'draw'), 0, [1]);
    expect(would(s, 0)).toEqual({ did: 'Ana placed 1 warrior in Fox 1.', isLast: true });
  });
});

describe('since your last turn', () => {
  const groups = (s: Session) => groupLog(publicLog(s, null), namesFor(s));
  const first = (s: Session, you: number | null) => {
    const since = sinceLastTurn(groups(s), you);
    return since === null ? null : groups(s)[since]?.lines[0]?.text;
  };
  test('starts with the turn after yours', () => {
    const start = realGame();
    expect(first(start, 0)).toBeNull();
    const second = act(start, 'end');
    expect(first(second, 0)).toBe('Turn 2: Ben');
    expect(first(second, 1)).toBeNull();
    let fifth = newGame(3);
    for (let i = 0; i < 4; i++) fifth = act(fifth, 'end');
    expect(first(fifth, 1)).toBe('Turn 3: Cat');
    expect(first(fifth, 0)).toBe('Turn 5: Ben');
    expect(first(fifth, 2)).toBe('Turn 4: Ana');
  });
  test('is nothing for someone who watches', () => {
    expect(first(act(newGame(2), 'end'), null)).toBeNull();
  });
});

describe('receiving part of the log', () => {
  const entry = (version: number): PublicLogEntry => ({ type: 'step', version, seat: 0, events: [] });
  test('adds to the end', () => {
    expect(spliceLog([entry(1)], { from: 1, entries: [entry(2)] })).toEqual([entry(1), entry(2)]);
  });
  test('replaces from the index on', () => {
    const log = [entry(1), entry(2), entry(3)];
    expect(spliceLog(log, { from: 1, entries: [entry(9)] })).toEqual([entry(1), entry(9)]);
    expect(spliceLog(log, { from: 0, entries: [entry(9)] })).toEqual([entry(9)]);
  });
  test('refuses to leave a gap', () => {
    expect(spliceLog([entry(1)], { from: 2, entries: [entry(3)] })).toBeNull();
  });
});

test('the same thing several times in a row is one, up to where it led to more', () => {
  const group = (key: number, seat: number, ...texts: string[]): LogGroup => ({
    ...{ key, version: key, seat, kind: 'action' },
    lines: texts.map((text) => ({ text, undone: false })),
  });
  const folded = foldRepeats([
    group(0, 0, 'Recruits.'),
    group(1, 0, 'Recruits.'),
    group(2, 0, 'Recruits.', 'Draws a card.'),
    group(3, 0, 'Recruits.'),
    group(4, 1, 'Recruits.'),
  ]);
  expect(folded.map((g) => [g.key, g.version, g.times, g.lines.length])).toEqual([
    [0, 2, 3, 2],
    [3, 3, 1, 1],
    [4, 4, 1, 1],
  ]);
});

test('new to the table until the first turn is over', () => {
  const log = publicLog(realGame(), null);
  expect(isNewToTheTable(log, 1, 0)).toBe(true);
  expect(isNewToTheTable(log, 2, 0)).toBe(false);
  expect(isNewToTheTable(log, 2, 1)).toBe(true);
});

test('an action goes on under the same name after somebody else had to answer', () => {
  const placed = (at: string) =>
    ({ type: 'piecesPlaced', seat: 0, kind: 'warrior', name: 'warrior', count: 1, at }) as PublicEvent;
  const log = (answer: PublicEvent[]): PublicLogEntry[] => [
    { type: 'start', version: 0, events: [{ type: 'turnStarted', seat: 0, number: 1 }] },
    { type: 'step', version: 1, seat: 0, events: [placed('c1')] },
    { type: 'step', version: 2, seat: 1, events: [...answer, placed('c2')] },
  ];
  const said = (answer: PublicEvent[]) =>
    groupLog(log(answer), names)
      .slice(-2)
      .map((g) => [g.kind, g.seat, g.lines.length]);
  expect(said([])).toEqual([
    ['turn', 0, 1],
    ['action', 0, 2],
  ]);
  const gave = {
    type: 'cardMoved',
    card: null,
    from: { zone: 'hand', seat: 1 },
    to: { zone: 'hand', seat: 2 },
  };
  expect(said([gave as PublicEvent])).toEqual([
    ['action', 1, 1],
    ['action', 0, 1],
  ]);
  expect(groupLog(log([gave as PublicEvent]), names).at(-1)?.began).toMatch(/placed 1 warrior in/);
  expect(lastDeed(log([]))).toMatchObject({ seat: 0, version: 2, places: ['c2'] });
});
