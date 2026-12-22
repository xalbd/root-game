import { answerUndo, logRejoin, type PublicEvent, requestUndo, type Session } from '@root/engine';
import type { PublicLogEntry } from '@root/protocol';
import { describe, expect, test } from 'vitest';
import { act, namesFor, newGame, publicLog } from '../test/fixtures.ts';
import { activeBattle, groupLog, spliceLog, undoneVersions } from './log.ts';
import { sentence } from './sentence.ts';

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

describe('sentences', () => {
  test('a hidden card is just a card', () => {
    expect(
      say({ type: 'cardMoved', card: null, from: { zone: 'deck' }, to: { zone: 'hand', seat: 1 } }),
    ).toBe('Ben drew a card.');
    expect(
      say({ type: 'cardMoved', card: null, from: { zone: 'hand', seat: 1 }, to: { zone: 'hand', seat: 2 } }),
    ).toBe('Ben gave Cat a card.');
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

describe('grouping', () => {
  const ambush = newGame(2, (s) => {
    s.hands = [['anvil-fox-1'], ['ambush-fox-1']];
    s.board.c6 = { warriors: { 0: 4, 1: 4 }, buildings: [], tokens: [], ruin: null };
  });

  test('a battle and its answers make one group', () => {
    const s = act(act(act(ambush, 'battle:c6:1'), 'ambush:ambush-fox-1'), 'decline');
    const battle = texts(s).at(-1);
    expect(battle?.slice(0, 4)).toEqual([
      'Ana attacked Ben in Fox 6 (centre left).',
      'Ben ambushed with Ambush! (Fox).',
      'Ana did not foil the ambush.',
      'Ana lost 2 warriors in Fox 6 (centre left).',
    ]);
  });
  test('what follows a battle starts a new group', () => {
    const s = act(act(act(ambush, 'battle:c6:1'), 'decline'), 'recruit');
    expect(texts(s).at(-1)).toEqual(['Ana placed 1 warrior in Fox 1 (top left).']);
  });
  test('turns get a heading', () => {
    expect(texts(act(newGame(2), 'end'))).toEqual([['The game starts. Ana goes first'], ['Turn 2: Ben']]);
  });
  test('rejoining during a battle gets a line of its own, and the battle goes on below it', () => {
    const s = act(logRejoin(act(ambush, 'battle:c6:1'), 1, 0), 'ambush:ambush-fox-1');
    expect(texts(s).slice(-3)).toEqual([
      ['Ana attacked Ben in Fox 6 (centre left).'],
      ['Ben rejoined on a new device, confirmed by Ana.'],
      ['Ben ambushed with Ambush! (Fox).'],
    ]);
    expect(activeBattle(publicLog(s, null))).not.toBeNull();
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

describe('the battle in progress', () => {
  const started = act(newGame(2), 'battle:c6:1');
  test('is found while someone is answering', () => {
    expect(activeBattle(publicLog(started, 1))).toEqual({ attacker: 0, defender: 1, at: 'c6' });
  });
  test('is over after the dice', () => {
    expect(activeBattle(publicLog(act(started, 'decline'), 1))).toBeNull();
  });
  test('is gone when it is undone', () => {
    expect(activeBattle(publicLog(undo(started, 0, []), 1))).toBeNull();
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
