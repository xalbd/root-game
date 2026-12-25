import type { Ctx, FrameHandler } from '../core/module.ts';
import type { Frame, Phase } from '../core/types.ts';
import { checkDominance } from './dominance.ts';
import { allSources, factionOf, isAutomaton, sourcesOf } from './hooks.ts';
import { offerEffects } from './phaseActions.ts';
import { scorePass } from './terrain.ts';
import { runTriggers } from './triggers.ts';

const PHASES: Phase[] = ['birdsong', 'daylight', 'evening'];
type Turn = {
  phase: Phase;
  /** When the faction's part of the phase began. If nobody has been asked since, there is nothing new to offer. */
  since: number;
};
const data = (f: Frame) => f.data as Turn;

/** Every turn has the same three phases (Law 1.4.1). What happens in them is up to the faction. */
export const turn: FrameHandler = {
  enter(c, f) {
    const { seat, number } = c.s.turn;
    const { phase, since } = data(f);
    const module = factionOf(c, seat);
    const offers = module.offers?.[phase] ?? 'both';
    switch (f.step) {
      case 'begin':
        c.emit({ type: 'phaseStarted', seat, phase });
        c.goto('main');
        if (phase === 'birdsong') checkDominance(c, seat); // 3.3.1.1
        if (!isAutomaton(c, seat)) offerEffects(c, 'start', offers === 'both' || offers === 'start');
        if (phase !== 'birdsong') return;
        // Pushed last, so it comes first.
        return runTriggers(
          c,
          allSources(c).flatMap(({ hooks, self }) => hooks.onTurnStart?.(c, self, seat) ?? []),
          null,
        );
      case 'main': {
        c.goto('end', { phase, since: c.version } satisfies Turn);
        const frame = module.phases[phase];
        if (frame) c.push(frame, 'start');
        return;
      }
      case 'end':
        c.goto('next');
        if ((offers === 'both' || offers === 'end') && c.version > since) offerEffects(c, 'end', true);
        return;
      case 'next': {
        const last = sourcesOf(c, seat).flatMap(
          ({ hooks, self }) => hooks.onPhaseEnd?.(c, self, phase) ?? [],
        );
        c.goto('over');
        return runTriggers(c, last, null);
      }
      case 'over': {
        const next = PHASES[PHASES.indexOf(phase) + 1];
        if (!next) {
          scorePass(c, seat);
          if (c.s.winners.length > 0) return;
          c.goto('last');
          if (c.s.hirelings) c.push('hirelings.turn', 'tire');
          return;
        }
        return c.goto('begin', { phase: next, since: 0 } satisfies Turn);
      }
      case 'last':
        c.emit({ type: 'turnStarted', seat: (seat + 1) % c.s.seats.length, number: number + 1 });
        return c.goto('begin', startOfGame);
      default:
        throw new Error(`unknown turn step ${f.step}`);
    }
  },
};
export const startOfGame = { phase: 'birdsong', since: 0 } satisfies Turn;

/**
 * End the current phase at once, dropping whatever is in progress in it (Law 7.7.4). Return right after calling
 * this: the frame that called it is gone.
 */
export function endPhase(c: Ctx) {
  const i = c.s.stack.findIndex((f) => f.kind === 'turn');
  const frame = c.s.stack[i];
  if (!frame) throw new Error('no turn is in progress');
  c.s.stack.splice(i + 1);
  frame.step = 'over';
}
