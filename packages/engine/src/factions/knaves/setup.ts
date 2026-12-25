import type { FrameHandler } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { championAt, mapOf } from '../../rules/queries.ts';
import { CAPTAIN_IDS, CAPTAINS, type Captain, CREW } from './board.ts';
import { ownOf, say } from './state.ts';

/** Law 18.3. */
export const setup: FrameHandler = {
  enter(c, f) {
    const { seat, beside: dealt = CAPTAIN_IDS } = f.data as { seat: Seat; beside?: string[] };
    const { captains } = ownOf(c, seat);
    if (captains.length < CREW) {
      const left = CREW - captains.length;
      return c.ask({
        seat,
        kind: 'knaves.captain',
        lawRef: dealt === CAPTAIN_IDS ? '18.3.2' : '19.8.2.4',
        prompt: `Choose ${left === CREW ? 'three Captains, one after the other' : left === 1 ? 'your last Captain' : 'your second Captain'}. Each brings two items and an ability.`,
        options: CAPTAIN_IDS.filter((id) => dealt.includes(id) && !captains.includes(id)).map((id) => {
          const { name, items, brief } = CAPTAINS[id];
          return { id, action: 'chooseCaptain', label: `${name} (${brief}): ${items.join(', ')}` };
        }),
        unavailable: [],
      });
    }
    const next = captains.find((x) => championAt(c, seat, x) === null);
    if (!next) {
      c.pop();
      // 18.3.4. Each chosen Captain brings its own, so two can be the same.
      for (const captain of captains)
        for (const item of CAPTAINS[captain].items)
          c.emit({
            type: 'itemMoved',
            item: { id: `${captain}-${item}`, item },
            from: { zone: 'box' },
            to: { zone: 'seat', seat },
          });
      return;
    }
    const taken = captains.flatMap((x) => {
      const place = championAt(c, seat, x);
      return place?.at === 'forest' ? [place.forest] : [];
    });
    c.ask({
      seat,
      kind: 'knaves.forest',
      lawRef: '18.3.3',
      prompt: `Choose a forest for the ${CAPTAINS[next].name} and a Skunk.`,
      options: mapOf(c)
        .forests.filter(({ id }) => !taken.includes(id))
        .map(({ id }) => ({
          id: `forest:${id}`,
          action: 'placeCaptain',
          label: `Place the ${CAPTAINS[next].name}`,
          subject: { type: 'piece', seat, kind: 'warrior', name: next },
          from: { at: 'supply', seat },
          to: { at: 'forest', forest: id },
        })),
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.action === 'chooseCaptain')
      return say(c, seat, { type: 'captainChosen', captain: o.id as Captain });
    if (o.to?.at !== 'forest' || o.subject?.type !== 'piece') throw new Error(`${o.id} is not a forest`);
    for (const name of [o.subject.name, 'warrior'])
      c.emit({ type: 'warriorsCamped', seat, name, forest: o.to.forest, count: 1 });
  },
};
