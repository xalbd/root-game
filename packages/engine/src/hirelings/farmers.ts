import type { Option } from '../core/decisions.ts';
import type { FrameHandler, Game } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { battleOptions, takeBattle } from '../rules/actions.ts';
import { drawCards } from '../rules/cards.ts';
import { type Hired, placeAmong, type SettingUp } from '../rules/hirelings.ts';
import { partiesOf } from '../rules/hooks.ts';
import { inClearing, placePieces, removePieces } from '../rules/pieces.ts';
import {
  buildingsAt,
  canPlace,
  clearingsOf,
  controllerIn,
  doesRule,
  inSupply,
  openSlots,
  placesOf,
  warriorsAt,
} from '../rules/queries.ts';
import { atController, dataOf, hireling, ownSeat, start, warriors } from './base.ts';
import { oneAtEach } from './frames.ts';

const LAW = '22.2';
const FARM = 'farm';
const pieces = { ...warriors(9), [FARM]: { kind: 'building' as const, count: 4 } };
const BOTH = { [FARM]: 1, warrior: 1 };

const farms = (g: Game, seat: Seat) => clearingsOf(g).filter((at) => buildingsAt(g, at, seat, FARM) > 0);
const fieldsFor = (g: Game, seat: Seat, among: ClearingId[]) =>
  among.filter((at) => openSlots(g, at) > 0 && canPlace(g, seat, FARM, at));
/** With a slot, and fewer warriors of anyone than the others that have one. */
function quietest(g: Game, seat: Seat): ClearingId[] {
  const crowd = (at: ClearingId) => partiesOf(g).reduce((n, x) => n + warriorsAt(g, at, x), 0);
  const places = fieldsFor(g, seat, clearingsOf(g));
  const least = Math.min(...places.map(crowd));
  return places.filter((at) => crowd(at) === least);
}

type Work = { seat: Seat };
const act: FrameHandler = {
  enter(c, f) {
    const { seat } = dataOf<Work>(f);
    const by = controllerIn(c, seat);
    if (f.step === 'harvest') {
      c.goto('choose');
      if (by === null || !farms(c, seat).some((at) => doesRule(c, by, at))) return;
      placeAmong(c, {
        by: seat,
        hireling: seat,
        group: { [FARM]: 1 },
        among: quietest(c, seat),
        times: 1,
        prompt: 'Place a farm in one of the clearings with the fewest warriors.',
      });
      return drawCards(c, by);
    }
    const fields = farms(c, seat);
    const fights = battleOptions(c, seat, (at) => fields.includes(at));
    const canGrow = inSupply(c, seat, 'warrior') > 0 && fields.some((at) => canPlace(c, seat, 'warrior', at));
    const options: Option[] = [
      ...fights,
      ...(canGrow ? [start('grow', 'Place 1 warrior at each farm')] : []),
    ];
    if (options.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'farmers.act',
      lawRef: LAW,
      prompt: 'Battle at a farm, or place a warrior at each farm.',
      options,
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    c.pop();
    if (o.action === 'battle') return takeBattle(c, seat, o);
    oneAtEach(c, seat, placesOf(c, seat, FARM), 'Place 1 warrior at each farm.');
  },
};
export const farmers = hireling({
  id: 'farmers',
  pieces,
  setup: 'farmers.setup',
  whenHired: 'farmers.hired',
  frames: {
    'farmers.setup': {
      enter(c, f) {
        const { seat, by } = dataOf<SettingUp>(f);
        c.pop();
        placeAmong(c, {
          by,
          hireling: seat,
          group: BOTH,
          among: fieldsFor(c, seat, clearingsOf(c)),
          times: 2,
          apart: true,
          lawRef: '19.6.3',
          prompt: 'Place a farm and a Farmer warrior each in 2 clearings.',
        });
      },
    },
    'farmers.hired': {
      enter(c, f) {
        const { seat } = dataOf<Hired>(f);
        c.pop();
        if (farms(c, seat).length > 0) return;
        const fields = fieldsFor(c, seat, atController(c, seat));
        const hasField = fields.length > 0;
        placeAmong(c, {
          by: seat,
          hireling: seat,
          // Without room for a farm, the warrior comes alone (Law 1.5.4).
          group: hasField ? BOTH : { warrior: 1 },
          among: hasField ? fields : atController(c, seat),
          times: 1,
          prompt: `Place ${hasField ? 'a farm and ' : ''}a Farmer warrior in a clearing with your pieces.`,
        });
      },
    },
    'farmers.act': act,
  },
  hooks: { isWorthless: true },
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options: (g, self) => (farms(g, ownSeat(self)).length > 0 ? [start('act', 'work on the farms')] : []),
        use: (c, self) => c.push('farmers.act', 'harvest', { seat: ownSeat(self) } satisfies Work),
      },
    },
  ],
});

export const struggling = hireling({
  id: 'struggling',
  pieces,
  whenHired: 'struggling.hired',
  frames: {
    'struggling.hired': {
      enter(c, f) {
        const { seat, from } = dataOf<Hired>(f);
        c.pop();
        const lost = clearingsOf(c).filter((at) => from === null || !doesRule(c, from, at));
        removePieces(
          c,
          'effect',
          lost.flatMap((at) =>
            (
              [
                ['building', FARM, buildingsAt(c, at, seat, FARM)],
                ['warrior', 'warrior', warriorsAt(c, at, seat)],
              ] as const
            ).map(([kind, name, count]) => ({ seat, kind, name, count, at, by: seat })),
          ),
        );
      },
    },
  },
  hooks: { isWorthless: true },
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options(g, self) {
          const seat = ownSeat(self);
          const room = (name: string, at: ClearingId) =>
            inSupply(g, seat, name) > 0 && canPlace(g, seat, name, at);
          return clearingsOf(g)
            .filter((at) => doesRule(g, self.seat, at))
            .flatMap((at): Option[] => {
              const farm = room(FARM, at) && openSlots(g, at) > 0;
              const warrior = room('warrior', at);
              if (!farm && !warrior) return [];
              const both = farm && warrior;
              return [
                {
                  id: `settle:${at}`,
                  action: 'settle',
                  label: both
                    ? 'place a farm and a warrior, and draw a card'
                    : `place a ${farm ? 'farm' : 'warrior'} only`,
                  subject: farm
                    ? { type: 'piece', seat, kind: 'building', name: FARM }
                    : { type: 'warrior', seat },
                  from: { at: 'supply', seat },
                  to: inClearing(at),
                },
              ];
            });
        },
        use(c, self, o) {
          const seat = ownSeat(self);
          if (o.to?.at !== 'clearing') throw new Error(`${o.id} is nowhere`);
          const { clearing } = o.to;
          const placed = [FARM, 'warrior'].map((name) => placePieces(c, seat, name, clearing));
          if (placed.every((n) => n > 0)) drawCards(c, self.seat);
        },
      },
    },
  ],
});
