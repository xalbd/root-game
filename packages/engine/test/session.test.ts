import { expect, test } from 'vitest';
import {
  answerUndo,
  applyIntent,
  logRejoin,
  newGame,
  type RngState,
  RULES_VERSION,
  requestUndo,
  rules,
  SCHEMA,
  type Session,
  type SessionResult,
  startSession,
  UNDO_EXPIRY_MS,
  undoStatus,
  validParam,
} from '../src/index.ts';
import { act, custom, decisionOf, newSession, setWarriors } from './helpers.ts';
import { pull, put } from './scene.ts';

const fresh: RngState = [91, 92, 93, 94];
const ok = (r: SessionResult): Session => {
  if (!r.ok) throw new Error(r.error);
  return r.session;
};
const withoutIds = (s: Session) => ({
  ...s.state,
  pending: s.state.pending.map(({ id: _, ...rest }) => rest),
});

test('a double click or a stale tab does nothing', () => {
  const s = newSession();
  const intent = { decisionId: decisionOf(s, 0).id, optionId: 'recruit' };
  const once = ok(applyIntent(s, 0, intent));
  expect(applyIntent(once, 0, intent)).toEqual({ ok: false, error: 'stale' });
  expect(applyIntent(s, 1, intent)).toEqual({ ok: false, error: 'not-your-decision' });
  expect(applyIntent(s, 0, { ...intent, optionId: 'win' })).toEqual({ ok: false, error: 'illegal-option' });
});

test('undoing your own move is free and exact, but the version still rises', () => {
  const s = newSession();
  const moved = act(s, 0, 'recruit');
  expect(undoStatus(moved, 0)).toEqual({ mode: 'free', toVersion: 0 });
  const back = ok(requestUndo(moved, 0, 0, fresh));
  expect(withoutIds(back)).toEqual(withoutIds(s));
  expect(back.version).toBe(2);
  expect(back.state.pending[0]?.id).not.toBe(s.state.pending[0]?.id);
  expect(back.log.at(-1)).toMatchObject({ type: 'undo', toVersion: 0, agreed: false });
  // An answer to the question as it was first asked, or to the one that was undone.
  for (const old of [s, moved]) {
    const intent = { decisionId: decisionOf(old, 0).id, optionId: 'recruit' };
    expect(applyIntent(back, 0, intent)).toEqual({ ok: false, error: 'stale' });
  }
});

test('drawing a card is a barrier: everyone else must agree, and the deck is reshuffled', () => {
  const s = newSession(3);
  const drew = act(s, 0, 'draw');
  expect(undoStatus(drew, 0).mode).toBe('ask');
  let r = ok(requestUndo(drew, 0, 0, fresh));
  expect(r.version).toBe(1); // nothing has happened yet
  const id = r.undo?.id ?? -1;
  expect(answerUndo(r, 0, id, true, 1, fresh).ok).toBe(false); // no vote for the player who asked
  r = ok(answerUndo(r, 1, id, true, 1, fresh));
  expect(answerUndo(r, 1, id, true, 1, fresh).ok).toBe(false); // and only one each
  r = ok(answerUndo(r, 2, id, true, 1, fresh));
  expect(r.state.hands).toEqual(s.state.hands);
  expect(r.state.deck.toSorted()).toEqual(s.state.deck.toSorted());
  expect(r.state.deck).not.toEqual(s.state.deck);
  expect(r.state.rng).not.toEqual(s.state.rng);
});

test('dice are a barrier even when the defender had no cards and was never asked', () => {
  let s = custom((x) => {
    setWarriors(x, { c7: { 0: 2, 1: 3 }, c1: { 0: 1 } });
    x.hands = [[], []];
  });
  s = act(s, 0, 'battle:c7:1');
  expect(s.history.every((h) => h.seat === 0)).toBe(true);
  expect(undoStatus(s, 0).mode).toBe('ask');
});

test("another player's answer is a barrier even when nothing was revealed", () => {
  let s = custom((x) => {
    setWarriors(x, { c7: { 0: 2, 1: 3 }, c1: { 0: 1 } });
    x.hands = [[], ['ambush-mouse-1']];
  });
  s = act(s, 0, 'battle:c7:1');
  expect(undoStatus(s, 0).mode).toBe('free'); // the defender hasn't answered
  s = act(s, 1, 'ambush:ambush-mouse-1');
  expect(undoStatus(s, 0)).toMatchObject({ mode: 'ask', toVersion: 0 });
});

/** The Marquise crafts a Favor card that removes a base. */
function favorAgainst(supporters: string[]) {
  const x = newGame(
    rules,
    { map: 'autumn', deck: 'base', factions: ['marquise', 'alliance'], targetScore: 30 },
    [1, 2, 3, 4],
    { schema: SCHEMA, rulesVersion: RULES_VERSION },
  );
  for (const at of ['c1', 'c8', 'c10']) put(x, 0, 'workshop', at, 1);
  put(x, 1, 'base-fox', 'c6', 1);
  x.deck.push(...x.hands.flat());
  x.hands = [pull(x, ['favor-of-the-foxes-fox-1']), []];
  x.seats[1]?.piles.supporters?.push(...pull(x, supporters));
  x.stack = [{ id: 0, kind: 'turn', step: 'begin', data: { phase: 'daylight', since: 0 } }];
  const s = startSession(x);
  return act(s, 0, decisionOf(s, 0).options.find((o) => o.action === 'craft')?.id ?? '');
}

test('law 8.2.4: removing a base tells about supporters, which cannot be taken back for free', () => {
  const shown = favorAgainst(['anvil-fox-1', 'root-tea-mouse-1']);
  expect(shown.state.discard).toContain('anvil-fox-1');
  expect(shown.history.every((h) => h.seat === 0)).toBe(true);
  expect(undoStatus(shown, 0).mode).toBe('ask');
  // Nothing is discarded, so there was no fox and no bird among them.
  expect(undoStatus(favorAgainst(['root-tea-mouse-1']), 0).mode).toBe('ask');
  expect(undoStatus(favorAgainst([]), 0).mode).toBe('free');
});

test('a refused, withdrawn, expired or overtaken request does nothing', () => {
  const drew = act(newSession(), 0, 'draw');
  const asked = ok(requestUndo(drew, 0, 0, fresh));
  const id = asked.undo?.id ?? -1;
  expect(ok(answerUndo(asked, 1, id, false, 1, fresh)).undo).toBeNull();
  expect(ok(answerUndo(asked, 0, id, false, 1, fresh)).undo).toBeNull();
  expect(answerUndo(asked, 1, id, true, UNDO_EXPIRY_MS, fresh)).toEqual({ ok: false, error: 'no-request' });
  expect(act(asked, 0, 'recruit').undo).toBeNull();
  // A late yes to the first request can't approve a second one.
  const again = ok(requestUndo(ok(answerUndo(asked, 1, id, false, 1, fresh)), 0, 2, fresh));
  expect(answerUndo(again, 1, id, true, 3, fresh)).toEqual({ ok: false, error: 'no-request' });
});

test('a line about rejoining changes nothing but the log', () => {
  const s = ok(requestUndo(act(newSession(), 0, 'draw'), 0, 0, fresh));
  const after = logRejoin(s, 1, 0);
  expect(after).toEqual({ ...s, log: [...s.log, { type: 'rejoin', version: s.version, seat: 1, by: 0 }] });
});

test('there is nothing to undo at the start', () => {
  expect(undoStatus(newSession(), 0)).toEqual({ mode: 'none' });
});

test('option parameters are checked', () => {
  const count = { type: 'count', min: 1, max: 3 } as const;
  const subset = { type: 'subset', size: 2, of: ['a', 'b', 'c'] } as const;
  const wood = { type: 'allocate', total: 3, max: { c1: 2, c2: 2 } } as const;
  const check = (p: Parameters<typeof validParam>[0], good: unknown[], bad: unknown[]) => {
    for (const v of good) expect(validParam(p, v as never), JSON.stringify(v)).toBe(true);
    for (const v of bad) expect(validParam(p, v as never), JSON.stringify(v)).toBe(false);
  };
  check(undefined, [undefined], [1, null]);
  check(count, [1, 3], [undefined, 0, 4, 1.5, '1', null]);
  check({ ...subset, of: [...subset.of] }, [['a', 'c']], [['a'], ['a', 'a'], ['a', 'z'], 'ab', undefined]);
  check(wood, [{ c1: 1, c2: 2 }], [{ c1: 3 }, { c1: 1 }, { c1: -1, c2: 4 }, { toString: 3 }, [], null]);
});
