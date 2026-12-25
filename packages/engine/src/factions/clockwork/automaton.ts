import type { Automaton } from '../../core/automaton.ts';
import type { FactionEvent } from '../../core/events.ts';
import type { FactionModule, Hooks } from '../../core/module.ts';
import type { Json } from '../../core/types.ts';
import { ORDER } from './order.ts';
import { LAW, SCRIPT, scriptFrame, stepNow } from './script.ts';

type Parts<S extends Json, E extends FactionEvent> = Pick<
  FactionModule<S, E>,
  'id' | 'setupOrder' | 'pieces' | 'initial' | 'setup' | 'evolve' | 'summary' | 'frames'
> &
  Partial<FactionModule<S, E>> & { automaton: Automaton };

/** A bot of Law of Rootbotics 2.8: no hand, no surprises, and one point for any item (1.1.2). */
export function automaton<S extends Json, E extends FactionEvent>(parts: Parts<S, E>): FactionModule<S, E> {
  const hooks: Hooks = { ignoresAmbush: () => true, itemPoints: () => 1, ...parts.hooks };
  return {
    redact: (e) => e,
    crafters: () => [],
    phases: { birdsong: SCRIPT, daylight: SCRIPT, evening: SCRIPT },
    offers: { birdsong: 'none', daylight: 'none', evening: 'none' },
    ...parts,
    // 3.2: it takes the place of the other, whose pieces it has.
    notWith: { ...parts.notWith, [parts.automaton.standsFor]: `${LAW} 3.2` },
    piles: { [ORDER]: 'all', ...parts.piles },
    frames: { [SCRIPT]: scriptFrame, ...parts.frames },
    hooks,
    summary: (g, seat) => ({ ...(parts.summary(g, seat) as object), step: stepNow(g, seat) }),
  };
}
