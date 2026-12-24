import type { FrameHandler, Game } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { battleOptions } from '../rules/actions.ts';
import { type Hired, placeAmong, type SettingUp } from '../rules/hirelings.ts';
import { placePieces } from '../rules/pieces.ts';
import {
  adjacentTo,
  buildingsAt,
  canPlace,
  clearingsOf,
  inSupply,
  openSlots,
  placesOf,
} from '../rules/queries.ts';
import { dataOf, hireling, ownSeat, placesWith, start, warriors } from './base.ts';
import { battleInEach } from './frames.ts';

const LAW = '22.2';
const VAULT = 'vault';
const vaultsAt = (g: Game, seat: Seat): ClearingId[] => [...new Set(placesOf(g, seat, VAULT))];
const open = (g: Game, seat: Seat, places: ClearingId[]) =>
  inSupply(g, seat, VAULT) > 0 ? places.filter((at) => canPlace(g, seat, VAULT, at)) : [];

const found = (g: Game, by: Seat, seat: Seat) => ({
  by,
  hireling: seat,
  group: { [VAULT]: 1, warrior: 2 },
  among: clearingsOf(g).filter((at) => openSlots(g, at) > 0),
  times: 1,
  prompt: 'Place a vault and 2 Keeper warriors in a clearing with an open slot.',
});

const act: FrameHandler = {
  enter(c, f) {
    const { seat } = dataOf<{ seat: Seat }>(f);
    const vaults = vaultsAt(c, seat);
    if (f.step === 'place') {
      c.goto('choose');
      const near = open(c, seat, [...new Set(vaults.flatMap((at) => [at, ...adjacentTo(c, at)]))]);
      return near.length > 0
        ? placeAmong(c, {
            by: seat,
            hireling: seat,
            group: { [VAULT]: 1 },
            among: near,
            times: 1,
            may: true,
            prompt: 'Place a vault where one is, or next to it?',
          })
        : placeAmong(c, {
            by: seat,
            hireling: seat,
            group: { [VAULT]: 1, warrior: 1 },
            among: open(c, seat, clearingsOf(c)),
            times: 1,
            prompt: 'Place a vault and a Keeper warrior in any clearing.',
          });
    }
    const canFight = battleOptions(c, seat, (at) => vaults.includes(at)).length > 0;
    const canGrow = inSupply(c, seat, 'warrior') > 0 && vaults.some((at) => canPlace(c, seat, 'warrior', at));
    if (f.step === 'grow') {
      // With too few warriors left, they choose where these go (1.5.4).
      c.pop();
      const each = placesOf(c, seat, VAULT).filter((at) => canPlace(c, seat, 'warrior', at));
      if (inSupply(c, seat, 'warrior') >= each.length)
        for (const at of each) placePieces(c, seat, 'warrior', at);
      else
        placeAmong(c, {
          by: seat,
          hireling: seat,
          group: { warrior: 1 },
          among: vaults,
          times: inSupply(c, seat, 'warrior'),
          apart: true,
          prompt: 'There are not enough warriors for every vault. Choose where to place one.',
        });
      return;
    }
    if (f.step !== 'choose' || (!canFight && !canGrow)) return c.pop();
    c.ask({
      seat,
      kind: 'vaults.act',
      lawRef: LAW,
      prompt: [
        ...(canFight ? ['Battle in each clearing with a vault'] : []),
        ...(canGrow
          ? [canFight ? 'place a Keeper warrior at each vault' : 'Place a Keeper warrior at each vault']
          : []),
      ]
        .join(', or ')
        .concat('?'),
      options: [
        ...(canFight ? [start('battle', 'Battle at each vault')] : []),
        ...(canGrow ? [start('grow', 'Place a warrior at each vault')] : []),
        start('done', 'Neither'),
      ],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.action === 'grow') return c.goto('grow');
    c.pop();
    if (o.action === 'battle') battleInEach(c, seat, vaultsAt(c, seat), true);
  },
};

export const vaults = hireling({
  id: 'vaults',
  pieces: { ...warriors(6), [VAULT]: { kind: 'building', count: 6 } },
  setup: 'vaults.setup',
  whenHired: 'vaults.hired',
  frames: {
    'vaults.setup': {
      enter(c, f) {
        const { seat, by } = dataOf<SettingUp>(f);
        c.pop();
        placeAmong(c, { ...found(c, by, seat), lawRef: '19.6.3' });
      },
    },
    'vaults.hired': {
      enter(c, f) {
        const { seat } = dataOf<Hired>(f);
        c.pop();
        const isGone =
          placesWith(c, seat).length === 0 && !clearingsOf(c).some((at) => buildingsAt(c, at, seat) > 0);
        if (isGone) placeAmong(c, found(c, seat, seat));
      },
    },
    'vaults.act': act,
  },
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options: () => [start('act', 'place a vault, then battle or place warriors')],
        use: (c, self) => c.push('vaults.act', 'place', { seat: ownSeat(self) }),
      },
    },
  ],
});

export const bodyguards = hireling({
  id: 'bodyguards',
  controls: [{ ignoresFirstHit: () => 'Badger Bodyguards' }],
});
