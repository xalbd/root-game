import type { Option, Unavailable } from '../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../core/module.ts';
import type { Json, Seat } from '../core/types.ts';
import { own, ownOptions, type Usable } from './abilities.ts';
import { dominanceOptions, takeDominance } from './dominance.ts';
import { allSources, sourcesOf } from './hooks.ts';
import { openings, takeOpening } from './terrain.ts';

/** What works at the start of the phase only, at any time in it, or both. */
type When = readonly ('start' | 'any' | 'menu')[];

function usable(g: Game, seat: Seat, when: When): Usable[] {
  return sourcesOf(g, seat).flatMap(({ hooks, self }) => {
    const action = hooks.phaseAction;
    if (!action || !when.includes(action.at)) return [];
    if (action.phase !== 'every' && action.phase !== g.s.turn.phase) return [];
    const u = own(self, action.options(g, self));
    return u.options.length > 0 && !g.s.turn.used.includes(u.key) ? [u] : [];
  });
}
const mustUse = (g: Game, seat: Seat): Usable[] =>
  usable(g, seat, ['start']).filter(({ self }) =>
    sourcesOf(g, seat).some(
      (x) => x.self.card === self.card && x.self.landmark === self.landmark && x.hooks.phaseAction?.must,
    ),
  );
const phaseOptions = (g: Game, seat: Seat, when: When): Option[] => usable(g, seat, when).flatMap(ownOptions);

/** Carry out a choice from `phaseOptions`. Returns when it was used, or null if it isn't one of those. */
function usePhaseOption(c: Ctx, seat: Seat, o: Option, param: Json | undefined): When[number] | null {
  for (const { hooks, self } of sourcesOf(c, seat)) {
    const action = hooks.phaseAction;
    if (!action || !o.id.startsWith(`use:${own(self, []).key}:`)) continue;
    const u = own(self, action.options(c, self));
    const chosen = u.options[ownOptions(u).findIndex((x) => x.id === o.id)];
    if (!chosen) continue;
    c.emit({ type: 'abilityUsed', seat, key: u.key, card: self.card });
    action.use(c, self, chosen, param);
    return action.at;
  }
  return null;
}

/**
 * What any faction may do in its own turn, to add to every menu it shows in Birdsong, Daylight or Evening: crafted
 * effects that work at any time in the phase, in Daylight dominance cards (Law 3.3.1, 3.3.4) and closed paths (25.4.3),
 * and what another faction lets them do, unless this is the last step of the turn (1.4.3).
 */
export function sharedActions(
  g: Game,
  seat: Seat,
  isLastStep = false,
): { options: Option[]; unavailable: Unavailable[] } {
  const dominance = g.s.turn.phase === 'daylight' ? dominanceOptions(g, seat) : [];
  const paths = g.s.turn.phase === 'daylight' ? openings(g, seat) : { options: [], unavailable: [] };
  const others = isLastStep
    ? []
    : othersOf(g, seat).flatMap(({ hooks, self }) => hooks.forOthers?.options(g, self, seat) ?? []);
  return {
    options: [
      ...phaseOptions(g, seat, ['any', 'menu']),
      ...dominance,
      ...paths.options,
      ...others.flatMap((x) => x.options),
    ],
    unavailable: [...paths.unavailable, ...others.flatMap((x) => x.unavailable)],
  };
}
const othersOf = (g: Game, seat: Seat) => allSources(g).filter(({ self }) => self.seat !== seat);
/** Carry out a choice from `sharedActions`. Returns false if it is one of the faction's own. */
export function takeShared(c: Ctx, seat: Seat, o: Option, param: Json | undefined): boolean {
  return (
    takeDominance(c, seat, o) ||
    takeOpening(c, seat, o) ||
    usePhaseOption(c, seat, o, param) !== null ||
    othersOf(c, seat).some(({ hooks, self }) => hooks.forOthers?.take(c, self, seat, o))
  );
}

type Offer = { at: 'start' | 'end'; when: ('start' | 'any')[] };
/**
 * Offer crafted effects outside a menu, until the player continues or has none left. `anyTime` adds those that work
 * at any time in the phase.
 */
export function offerEffects(c: Ctx, at: 'start' | 'end', anyTime: boolean) {
  const when: Offer['when'] = [
    ...(at === 'start' ? ['start' as const] : []),
    ...(anyTime ? ['any' as const] : []),
  ];
  if (phaseOptions(c, c.s.turn.seat, when).length > 0) c.push('offer', 'ask', { at, when } satisfies Offer);
}
export const offer: FrameHandler = {
  enter(c, f) {
    const { seat, phase } = c.s.turn;
    const { at, when } = f.data as Offer;
    const musts = when.includes('start') ? mustUse(c, seat) : [];
    // What the player has to do keeps them at the start, where they choose the order.
    const options = phaseOptions(c, seat, musts.length > 0 ? ['start'] : when);
    const [only, another] = options;
    if (!only) return c.pop();
    if (musts.length > 0 && !another && !only.param) return void usePhaseOption(c, seat, only, undefined);
    const name = `${phase[0]?.toUpperCase()}${phase.slice(1)}`;
    c.ask({
      seat,
      kind: 'turn.effect',
      lawRef: '1.4.1',
      prompt: `Use an effect at the ${at} of ${name}?`,
      options: [
        ...options,
        ...(musts.length > 0 ? [] : [{ id: 'continue', action: 'continue', label: 'Continue' }]),
      ],
      unavailable: [],
    });
  },
  answer(c, f, d, o, param) {
    if (o.action === 'continue') return c.pop();
    const used = usePhaseOption(c, d.seat, o, param);
    // Law 1.4.1: what happens at the start comes before everything else, so using anything else ends the start.
    if (used === 'any') c.goto('ask', { ...(f.data as Offer), when: ['any'] });
  },
};
