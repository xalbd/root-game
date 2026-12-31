import { parentPort, workerData } from 'node:worker_threads';
import type { GameState } from '@root/engine';
import { matchOf, type Result } from './match.ts';

type Engine = typeof import('@root/engine');
type Runtime = typeof import('../../engine/src/core/runtime.ts');
export interface Job {
  /** Where the source of both engines is. The games go by the rules of the tested one. */
  tested: string;
  other: string;
  factions: string[];
  effort: number;
  /** The only faction to test, if not all of them. */
  as?: string;
}

/** More than any game of bots takes. */
const MAX_STEPS = 5000;
const { tested, other, factions, effort, as } = workerData as Job;
const engineIn = (folder: string): Promise<Engine> => import(`${folder}/index.ts`);
const [ours, theirs] = await Promise.all([engineIn(tested), engineIn(other)]);
const { begin, step }: Runtime = await import(`${tested}/core/runtime.ts`);

function play(n: number): Result {
  const match = matchOf(n, factions, as);
  const { rules } = ours;
  let state: GameState = begin(ours.setUp(match.factions, match.seed), 0, rules).state;
  let time = 0;
  let decisions = 0;
  for (let i = 0; state.winners.length === 0; i++) {
    const seat = state.pending[0]?.seat;
    if (seat === undefined || i === MAX_STEPS) throw new Error(`game ${n} got stuck`);
    const isTested = seat === match.tested;
    const before = performance.now();
    const intent = (isTested ? ours : theirs).decide(state, seat, [i, n, 1, 9], { effort });
    if (isTested) {
      time += performance.now() - before;
      decisions++;
    }
    const r = intent && step(state, i, seat, intent, rules);
    if (!r?.ok) throw new Error(`game ${n}: ${state.pending[0]?.kind} was not answered: ${r?.error}`);
    state = r.state;
  }
  return {
    faction: match.factions[match.tested] ?? '',
    won: state.winners.includes(match.tested) ? 1 / state.winners.length : 0,
    score: state.seats[match.tested]?.score ?? 0,
    turns: state.turn.number,
    pace: time / decisions,
  };
}

parentPort?.on('message', (n: number) => parentPort?.postMessage(play(n)));
