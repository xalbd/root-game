import { begin, step } from '../src/core/runtime.ts';
import { type GameState, type Json, type PendingDecision, rules, type Seat, viewFor } from '../src/index.ts';
import { dice, randomParam } from './bot.ts';

/** A game from its start, one answer at a time. */
export class Play {
  state: GameState;
  #version = 0;
  readonly #pick = dice(1);
  constructor(start: GameState) {
    ({ state: this.state } = begin(start, 0, rules));
  }
  decision(): PendingDecision {
    const [d] = this.state.pending;
    if (!d) throw new Error('nobody has anything to decide');
    return d;
  }
  options = (): string[] => this.decision().options.map((o) => o.id);
  view = (viewer: Seat | null) => viewFor(this.state, viewer, rules);
  answer(optionId: string, param?: Json) {
    const d = this.decision();
    const intent = { decisionId: d.id, optionId, ...(param === undefined ? {} : { param }) };
    const r = step(this.state, this.#version++, d.seat, intent, rules);
    if (!r.ok) throw new Error(`${r.error}: ${optionId} is not among ${this.options()}`);
    this.state = r.state;
  }
  /** Takes the first option of every other question. */
  until(kind: string) {
    for (let i = 0; this.decision().kind !== kind; i++) {
      if (i > 500) throw new Error(`${kind} never comes`);
      const [first] = this.decision().options;
      this.answer(first?.id ?? '', randomParam(first?.param, this.#pick));
    }
  }
}
