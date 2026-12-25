import type { Option } from './decisions.ts';
import type { Ctx, Game } from './module.ts';
import type { CardId, FactionId, Json, Phase, Seat } from './types.ts';

/*
 * A Clockwork bot follows a list of steps in each phase. Whatever it does on the table is a question with one option,
 * or with several between which chance decides, so that people can follow it at their own pace. The server answers.
 */

/** How far a phase has come. `done` are the acts of the current step, in order. `memo` lasts for the phase. */
export type Progress = { seat: Seat; phase: Phase; at: number; done: string[]; memo: Record<string, Json> };

/** Something a bot does. `run` is like an `answer`: what it pushes runs after it. */
export type Act = Omit<Option, 'param'> & { run(c: Ctx): void };

export type Step = {
  /** Of the Law of Rootbotics. */
  law: string;
  /** What the step is called on the faction board. */
  name: string;
} & (
  | {
      /** Before its first act. */
      start?(g: Game, p: Progress): void;
      /** What it can do next, or nothing once the step is over. The same as long as nothing changes. */
      acts(g: Game, p: Progress): Act[];
    }
  /** Without a pause. */
  | { does(c: Ctx, p: Progress): void }
);
export type Script = Record<Phase, Step[]>;

/** Law of Rootbotics 3.3.1. */
export type Level = 'easy' | 'default' | 'challenging' | 'nightmare';
/** How a bot was set up (3.3). */
export type BotChoice = { level: Level; traits: string[]; character?: string };

/** What everybody sees of any bot. `step` is what it is doing, by its name in the script, or null outside of its turn. */
export type AutomatonSummary = BotChoice & { step: string | null };

/** A difficulty or trait card, with Leder's text. */
export type BotCard = { name: string; text: string };
export interface Automaton {
  /** The faction whose place it takes, with the same pieces (3.2). */
  standsFor: FactionId;
  /** Which card sets the order (2.7), if it isn't one that they reveal for it. */
  orderCard?(g: Game, seat: Seat): CardId | null;
  script: Script;
  levels: Record<Exclude<Level, 'default'>, string>;
  /** By their ids. */
  traits: Record<string, BotCard>;
  /** Only for the Vagabot, who is one of them (7.3.1). */
  characters?: Record<string, BotCard>;
}
