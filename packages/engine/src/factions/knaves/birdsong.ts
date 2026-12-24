import type { FrameHandler } from '../../core/module.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { adjacentForests, championAt, mapOf } from '../../rules/queries.ts';
import { CAPTAINS, type Captain } from './board.ts';
import { ownOf, prisonersIn, say } from './state.ts';

const LAW = '18.4';

/** Law 18.4: Ready. */
export const birdsong: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const { captains, spent } = ownOf(c, seat);
    if (f.step === 'start') {
      const shared = sharedActions(c, seat);
      return c.ask({
        seat,
        kind: 'turn.action',
        lawRef: LAW,
        prompt: 'Choose the Captain who acts this turn.',
        options: [
          ...captains
            .filter((x) => !spent.includes(x))
            .map((id) => ({
              id: `ready:${id}`,
              action: 'ready',
              label: `Ready the ${CAPTAINS[id].name}`,
              subject: { type: 'piece' as const, seat, kind: 'warrior' as const, name: id },
              ...(championAt(c, seat, id) === null && {
                consequences: [
                  'They return to a forest of your choice. Prisoners there and in forests next to it go free, and you have only three actions.',
                ],
              }),
            })),
          ...shared.options,
        ],
        unavailable: shared.unavailable,
      });
    }
    const captain = f.data as Captain;
    c.ask({
      seat,
      kind: 'knaves.forest',
      lawRef: LAW,
      prompt: `Choose the forest where the ${CAPTAINS[captain].name} returns. Prisoners there and in forests next to it go free.`,
      options: mapOf(c).forests.map(({ id }) => ({
        id: `forest:${id}`,
        action: 'placeCaptain',
        label: `Place the ${CAPTAINS[captain].name}`,
        subject: { type: 'piece', seat, kind: 'warrior', name: captain },
        from: { at: 'supply', seat },
        to: { at: 'forest', forest: id },
      })),
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o, param) {
    if (takeShared(c, seat, o, param)) return;
    if (f.step === 'start') {
      if (o.subject?.type !== 'piece') throw new Error(`${o.id} is no Captain`);
      const captain = o.subject.name as Captain;
      const isLate = championAt(c, seat, captain) === null;
      say(c, seat, { type: 'readied', captain, isLate });
      return isLate ? c.goto('return', captain) : c.pop();
    }
    if (o.to?.at !== 'forest') throw new Error(`${o.id} is not a forest`);
    c.pop();
    const { forest } = o.to;
    c.emit({ type: 'warriorsCamped', seat, name: f.data as Captain, forest, count: 1 });
    for (const near of [forest, ...adjacentForests(c, forest)])
      for (const p of prisonersIn(c, seat, near))
        c.emit({ type: 'warriorsCamped', seat: p.seat, name: 'warrior', forest: near, count: -p.count });
  },
};
