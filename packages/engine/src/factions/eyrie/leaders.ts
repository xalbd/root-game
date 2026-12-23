import type { Option } from '../../core/decisions.ts';
import type { Ctx, Game, Hooks } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { type Column, type EyrieEvent, type Leader, ownOf } from './state.ts';

/** Law 7.8. `viziers` are the columns that the Loyal Viziers go to. */
export const LEADERS: Record<Leader, { name: string; viziers: [Column, Column] }> = {
  builder: { name: 'Builder', viziers: ['recruit', 'move'] },
  charismatic: { name: 'Charismatic', viziers: ['recruit', 'battle'] },
  commander: { name: 'Commander', viziers: ['move', 'battle'] },
  despot: { name: 'Despot', viziers: ['move', 'build'] },
};

const leads = (g: Game, seat: Seat, leader: Leader): boolean => ownOf(g, seat).leader === leader;

/** Neither deposed nor in charge. */
export function leadersLeft(g: Game, seat: Seat): Leader[] {
  const { leader, faceDown } = ownOf(g, seat);
  return (Object.keys(LEADERS) as Leader[]).filter((x) => x !== leader && !faceDown.includes(x));
}

/** Law 7.8.2. */
export const warriorsPerRecruit = (g: Game, seat: Seat): number => (leads(g, seat, 'charismatic') ? 2 : 1);

export function askForLeader(
  c: Ctx,
  seat: Seat,
  asked: { kind: 'eyrie.leader' | 'eyrie.turmoil'; lawRef: string; prompt: string },
) {
  c.ask({
    ...asked,
    seat,
    options: leadersLeft(c, seat).map(
      (leader): Option => ({
        id: `leader:${leader}`,
        action: 'chooseLeader',
        label: `${LEADERS[leader].name}: viziers in ${LEADERS[leader].viziers.join(' and ')}`,
      }),
    ),
    unavailable: [],
  });
}
/** The viziers follow the leader, so they need no event of their own (Law 7.3.4, 7.7.3). */
export function takeLeader(c: Ctx, seat: Seat, o: Option) {
  const leader = leadersLeft(c, seat).find((x) => o.id === `leader:${x}`);
  if (!leader) throw new Error(`${o.id} is not a leader`);
  c.emit({ type: 'faction', seat, event: { type: 'leaderChosen', leader } satisfies EyrieEvent });
}

export const hooks: Hooks = {
  winsRuleTies: () => true, // 7.2.2
  itemPoints: (g, { seat }, printed) => (leads(g, seat, 'builder') ? printed : 1), // 7.2.3, 7.8.1
  // 7.8.3
  extraHits: (g, { seat }, b) =>
    b.attacker === seat && leads(g, seat, 'commander') ? { name: LEADERS.commander.name, count: 1 } : null,
  // 7.8.4: once, however many are removed at the same time (FAQ).
  removalPoints: (g, { seat }, { cause, pieces }) =>
    leads(g, seat, 'despot') &&
    cause === 'battle' &&
    pieces.some((p) => p.by === seat && p.kind !== 'warrior')
      ? { points: 1, reason: 'the Despot' }
      : null,
};
