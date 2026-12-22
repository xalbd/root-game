import { expect, test } from 'vitest';
import { begin, step } from '../src/core/runtime.ts';
import {
  rules as appRules,
  type GameState,
  type Handlers,
  type Rules,
  setUp,
  TOY_FACTIONS,
} from '../src/index.ts';

/* Two seats decide at the same time, which no rule of the practice faction does. */

const PASS = [{ id: 'pass', action: 'pass', label: 'Pass' }];
const question = (seat: number, kind: string) => ({
  seat,
  kind,
  lawRef: '',
  prompt: '',
  options: PASS,
  unavailable: [],
});
const mark = (seat: number, reason: string) => ({ type: 'scored', seat, points: 1, reason }) as const;

/** Asks seats 0 and 1 together. Each answer starts a nested rule, which asks that seat something else. */
const handlers: Handlers = {
  both: {
    enter(c, f) {
      if (f.step === 'end') {
        c.emit(mark(2, `both ended with ${JSON.stringify(f.data)}`));
        c.pop();
        return c.push('idle', 'start');
      }
      for (const seat of [0, 1]) c.ask(question(seat, 'both'));
    },
    answer(c, f, d) {
      c.push('nested', 'start', d.seat);
      const answered = [...(f.data as number[]), d.seat];
      c.goto(answered.length === 2 ? 'end' : 'start', answered);
    },
  },
  nested: {
    enter: (c, f) => c.ask(question(f.data as number, 'nested')),
    answer(c, f, d) {
      c.emit(mark(d.seat, `nested of ${f.data}`));
      c.pop();
    },
  },
  idle: { enter: (c) => c.ask(question(0, 'idle')) },
};
const rules: Rules = { ...appRules, handlers };
const saved = <T>(x: T): T => JSON.parse(JSON.stringify(x));

function start() {
  const s = setUp(TOY_FACTIONS.slice(0, 3), [1, 2, 3, 4]);
  s.stack = [{ id: 0, kind: 'both', step: 'start', data: [] }];
  return begin(s, 0, rules).state;
}
const idFor = (s: GameState, seat: number) => s.pending.find((p) => p.seat === seat)?.id ?? 'none';
function answer(s: GameState, version: number, seat: number, decisionId = idFor(s, seat)) {
  const r = step(saved(s), version, seat, { decisionId, optionId: 'pass' }, rules);
  if (!r.ok) throw new Error(r.error);
  return { s: saved(r.state), reasons: r.events.map((e) => e.type === 'scored' && e.reason) };
}

test.each([
  [0, 1],
  [1, 0],
])('two seats asked together may answer in either order: %i, then %i', (first, second) => {
  const asked = start();
  const inFlight = idFor(asked, second); // chosen before the other answer arrived
  const one = answer(asked, 0, first).s;
  expect(one.pending).toMatchObject([{ seat: second, kind: 'both', id: inFlight }]);
  expect(one.stack.map((f) => f.kind)).toEqual(['both', 'nested']); // the nested rule waits

  const two = answer(one, 1, second, inFlight).s;
  expect(two.stack.map((f) => [f.kind, f.step])).toEqual([
    ['both', 'end'],
    ['nested', 'start'],
    ['nested', 'start'],
  ]);
  expect(new Set(two.stack.map((f) => f.id)).size).toBe(3);
  expect(two.pending).toMatchObject([{ seat: second, kind: 'nested' }]);

  const three = answer(two, 2, second);
  expect(three.reasons).toEqual([`nested of ${second}`]);
  const four = answer(three.s, 3, first);
  expect(four.reasons).toEqual([`nested of ${first}`, `both ended with [${first},${second}]`]);
  expect(four.s.stack.map((f) => f.kind)).toEqual(['idle']);
});

test('an answer to a question that is gone is stale, and another seat’s question is not yours', () => {
  const asked = start();
  const intent = { decisionId: idFor(asked, 0), optionId: 'pass' };
  expect(step(asked, 0, 1, intent, rules)).toEqual({ ok: false, error: 'not-your-decision' });
  const one = answer(asked, 0, 0).s;
  expect(step(one, 1, 0, intent, rules)).toEqual({ ok: false, error: 'stale' });
});

test('a rule may not end while its own question is open', () => {
  const careless: Handlers = { ...handlers, both: { enter() {}, answer: (c) => c.pop() } };
  const asked = start();
  const intent = { decisionId: idFor(asked, 0), optionId: 'pass' };
  expect(() => step(asked, 0, 0, intent, { ...rules, handlers: careless })).toThrow('is gone');
});
