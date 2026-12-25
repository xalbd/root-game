import type { Progress, Step } from '../../core/automaton.ts';
import type { FrameHandler, Game } from '../../core/module.ts';
import type { Frame, Phase, Seat } from '../../core/types.ts';
import { factionOf } from '../../rules/hooks.ts';

export const SCRIPT = 'clockwork.script';
export const ACT = 'clockwork.act';
/** Goes before the numbers of the Law of Rootbotics. */
export const LAW = 'Rootbotics';

/** Start the phase again from its first step. */
export function restart(p: Progress) {
  p.at = 0;
  p.done = [];
}

const stepsOf = (g: Game, seat: Seat, phase: Phase): Step[] =>
  factionOf(g, seat).automaton?.script[phase] ?? [];
/** What the bot is doing now, by the name of the step. Null outside of its turn. */
export function stepNow(g: Game, seat: Seat): string | null {
  const p = g.s.stack.findLast((f) => f.kind === SCRIPT)?.data as Progress | null | undefined;
  return p?.seat === seat ? (stepsOf(g, seat, p.phase)[p.at]?.name ?? null) : null;
}
const progress = (f: Frame) => f.data as Progress;

export const scriptFrame: FrameHandler = {
  enter(c, f) {
    if (f.data === null) {
      const { seat, phase } = c.s.turn;
      return c.goto('start', { seat, phase, at: 0, done: [], memo: {} } satisfies Progress);
    }
    const p = progress(f);
    const step = stepsOf(c, p.seat, p.phase)[p.at];
    if (!step) return c.pop();
    const goOn = () => {
      p.at++;
      p.done = [];
      c.goto('start', p);
    };
    if ('does' in step) {
      goOn();
      return step.does(c, p);
    }
    if (f.step === 'start') {
      c.goto('acts', p);
      step.start?.(c, p);
    }
    const acts = step.acts(c, p);
    if (acts.length === 0) return goOn();
    c.ask({
      seat: p.seat,
      kind: ACT,
      lawRef: `${LAW} ${step.law}`,
      prompt: step.name,
      options: acts.map(({ run: _, ...option }) => option),
      unavailable: [],
    });
  },
  answer(c, f, _d, o) {
    const p = progress(f);
    const step = stepsOf(c, p.seat, p.phase)[p.at];
    const act = step && 'acts' in step ? step.acts(c, p).find((x) => x.id === o.id) : undefined;
    if (!act) throw new Error(`no bot does ${o.id} now`);
    p.done.push(act.id);
    act.run(c);
  },
};
