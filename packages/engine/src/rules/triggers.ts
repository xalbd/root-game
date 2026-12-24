import type { Option } from '../core/decisions.ts';
import type { Ctx, FrameHandler, SideName, Trigger } from '../core/module.ts';
import type { Frame, Seat } from '../core/types.ts';
import { sideOf } from './inBattle.ts';

type Fight = { attacker: Seat; defender: Seat; ally: Seat | null; guards?: Seat[] };
type Queue = {
  /** Set if the triggers come from pieces removed in this battle. */
  fight: Fight | null;
  waiting: Trigger[];
  /** The side whose triggers go first, once the current player has said so. */
  side: SideName | null;
};
const data = (f: Frame) => f.data as Queue;

/** Resolve triggers one after another, before the frame that caused them goes on. */
export function runTriggers(c: Ctx, waiting: Trigger[], fight: Fight | null) {
  if (waiting.length === 0) return;
  const seats = fight && {
    attacker: fight.attacker,
    defender: fight.defender,
    ally: fight.ally,
    ...(fight.guards && { guards: fight.guards }),
  };
  c.push('triggers', 'next', { fight: seats, waiting, side: null } satisfies Queue);
}

/** Triggers that run the same frame with the same data are interchangeable. */
const signature = (t: Trigger) => JSON.stringify([t.kind, t.step, t.data]);

/** Law 4.3.6: in battle each side orders its own. Everything else is up to the current player (1.1.3). */
export const triggers: FrameHandler = {
  enter(c, f) {
    const q = data(f);
    if (q.waiting.length === 0) return c.pop();
    const sideFor = (t: Trigger) => q.fight && (sideOf(q.fight, t.because) ?? 'attacker');
    const free = q.waiting.findIndex((t) => t.independent);
    if (free >= 0) return run(c, q, free);

    if (q.side && !q.waiting.some((t) => sideFor(t) === q.side)) q.side = null;
    const first = q.waiting[0] as Trigger;
    const mixed = q.waiting.some((t) => sideFor(t) !== sideFor(first));
    if (q.side === null && mixed) {
      const of = (side: SideName) => q.waiting.filter((t) => sideFor(t) === side).map((t) => t.label);
      return askForSide(c, of('attacker'), of('defender'));
    }

    const side = q.side ?? sideFor(first);
    const choices = q.waiting.flatMap((t, i) => (sideFor(t) === side ? [{ t, i }] : []));
    const distinct = [...new Map(choices.toReversed().map((x) => [signature(x.t), x])).values()].toReversed();
    const [only] = distinct;
    if (only && distinct.length === 1) return run(c, q, only.i);
    c.ask({
      seat: side && q.fight ? q.fight[side] : c.s.turn.seat,
      kind: 'triggers.order',
      lawRef: side ? '4.3.6' : '1.1.3',
      prompt: 'Several things happen at once. Which comes first?',
      options: distinct.map(({ t, i }): Option => ({ id: `next:${i}`, action: 'next', label: t.label })),
      unavailable: [],
    });
  },
  answer(c, f, _d, o) {
    const q = data(f);
    if (o.action === 'side') q.side = o.id === 'side:attacker' ? 'attacker' : 'defender';
    else run(c, q, Number(o.id.slice('next:'.length)));
  },
};

function run(c: Ctx, q: Queue, i: number) {
  const [t] = q.waiting.splice(i, 1);
  if (!t) throw new Error('no such trigger');
  c.push(t.kind, t.step, t.data);
}

function askForSide(c: Ctx, attacker: string[], defender: string[]) {
  const effects = (labels: string[]) => [...new Set(labels)].join(', ');
  c.ask({
    seat: c.s.turn.seat,
    kind: 'triggers.side',
    lawRef: '1.1.3',
    prompt: 'Things happen on both sides at once. Whose come first?',
    options: [
      { id: 'side:attacker', action: 'side', label: `The attacker's: ${effects(attacker)}` },
      { id: 'side:defender', action: 'side', label: `The defender's: ${effects(defender)}` },
    ],
    unavailable: [],
  });
}
