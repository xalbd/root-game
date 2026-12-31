import type { Rules } from './module.ts';
import type { GameState } from './types.ts';

/*
 * Answers that the rules ask for again and again, such as who rules a clearing, kept while nothing changes. Only events
 * change the state, and `forget` runs after each of them. Outside of `remembering`, nothing is kept at all, so whoever
 * holds a state can do with it what they like.
 */

interface Memory {
  s: GameState;
  rules: Rules;
  answers: Map<string, unknown>;
}
let memory: Memory | null = null;
let how: 'on' | 'off' | 'checked' = 'on';

/** For tests: without any memory, or `checked`, which works out every answer anew and throws if it has changed. */
export function remember(way: typeof how) {
  how = way;
}

/** Answers about this state are kept until `run` is over. */
export function remembering<T>(s: GameState, rules: Rules, run: () => T): T {
  const before = memory;
  memory = how === 'off' ? null : { s, rules, answers: new Map() };
  try {
    return run();
  } finally {
    memory = before;
  }
}

/** Call it after any change to the state. */
export function forget() {
  if (memory && memory.answers.size > 0) memory.answers.clear();
}

/** The answer to `key`, which has to name everything that it depends on apart from the state and the rules. */
export function remembered<T>(g: { s: GameState; rules: Rules }, key: string, workOut: () => T): T {
  if (memory?.s !== g.s || memory.rules !== g.rules) return workOut();
  const { answers } = memory;
  if (answers.has(key)) {
    const known = answers.get(key) as T;
    if (how === 'checked') check(key, known, workOut());
    return known;
  }
  const answer = workOut();
  answers.set(key, answer);
  return answer;
}

function check(key: string, known: unknown, now: unknown) {
  const [a, b] = [JSON.stringify(known), JSON.stringify(now)];
  if (a !== b) throw new Error(`remembered ${a} for ${key}, but it is ${b} now`);
}
