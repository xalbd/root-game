import { expect } from 'vitest';
import { begin, step } from '../src/core/runtime.ts';
import { decide, type FactionId, rules, STANDARD, setUp } from '../src/index.ts';

/** Computer players among themselves, until somebody wins. Returns the kinds of events that happened. */
export function finish(factions: FactionId[], table: Partial<typeof STANDARD> = {}) {
  let { state } = begin(setUp(factions, [7, 7, 7, 7], { ...STANDARD, ...table }), 0, rules);
  const used = new Set<string>();
  let version = 0;
  while (state.winners.length === 0 && version < 900) {
    const seat = state.pending[0]?.seat ?? 0;
    const intent = decide(state, seat, [version, 1, 2, 3], { effort: 15 });
    const r = intent && step(state, version++, seat, intent, rules);
    if (!r?.ok) throw new Error(`could not answer ${state.pending[0]?.kind}: ${r?.error}`);
    state = r.state;
    for (const e of r.events) used.add(e.type);
  }
  expect(state.winners).not.toEqual([]);
  return used;
}
