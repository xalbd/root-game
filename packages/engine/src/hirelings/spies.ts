import type { FrameHandler, Game } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { battleOptions } from '../rules/actions.ts';
import { hasCardsToTake, takeRandomCard } from '../rules/cards.ts';
import { placeAmong, type SettingUp } from '../rules/hirelings.ts';
import { inClearing } from '../rules/pieces.ts';
import {
  clearingsOf,
  controllerIn,
  enemiesOf,
  enemyPlayersOf,
  isPresent,
  piecesAt,
  sameSuit,
} from '../rules/queries.ts';
import { dataOf, hireling, ownSeat, placesWith, start, warriors } from './base.ts';
import { battleInEach } from './frames.ts';

const LAW = '22.2';
const ONE = { warrior: 1 };

const setup: FrameHandler = {
  enter(c, f) {
    const { seat, by } = dataOf<SettingUp>(f);
    const [first] = placesWith(c, seat);
    if (f.step === 'start') c.goto('second');
    else c.pop();
    placeAmong(c, {
      by,
      hireling: seat,
      group: ONE,
      among:
        first === undefined ? clearingsOf(c).filter((at) => sameSuit(c, at).length > 0) : sameSuit(c, first),
      times: 1,
      lawRef: '19.6.3',
      prompt:
        first === undefined
          ? 'Place a Spy warrior. The other goes into another clearing of the same suit.'
          : 'Place the other Spy warrior in a clearing of the same suit.',
    });
  },
};

const robbed = (g: Game, seat: Seat, at: ClearingId) =>
  enemyPlayersOf(g, seat).filter((x) => isPresent(g, at, x) && hasCardsToTake(g, x));
const act: FrameHandler = {
  enter(c, f) {
    const { seat } = dataOf<{ seat: Seat }>(f);
    if (f.step === 'place') {
      c.goto('choose');
      return placeAmong(c, {
        by: seat,
        hireling: seat,
        group: ONE,
        among: clearingsOf(c).filter((at) => enemiesOf(c, seat).some((x) => isPresent(c, at, x))),
        times: 2,
        prompt: 'Place 2 Spy warriors in clearings with enemy pieces.',
      });
    }
    const places = placesWith(c, seat);
    const thefts = places.filter((at) => robbed(c, seat, at).length > 0);
    const canFight = battleOptions(c, seat, (at) => places.includes(at)).length > 0;
    if (thefts.length === 0) {
      c.pop();
      return battleInEach(c, seat, places);
    }
    c.ask({
      seat,
      kind: 'spies.act',
      lawRef: LAW,
      prompt: canFight
        ? 'Battle in each clearing with Spies, or take a random card from each enemy in one of them?'
        : 'Choose a clearing with Spies. You take a random card from each enemy there.',
      options: [
        ...(canFight ? [start('battle', 'Battle in each clearing')] : []),
        ...thefts.map((at) => ({
          id: `steal:${at}`,
          action: 'steal',
          label: 'Take a card from each enemy here',
          to: inClearing(at),
        })),
      ],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    c.pop();
    if (o.to?.at !== 'clearing') return battleInEach(c, seat, placesWith(c, seat));
    const to = controllerIn(c, seat);
    c.emit({ type: 'named', seat, name: 'Corvid Spies' });
    if (to !== null)
      for (const x of robbed(c, seat, o.to.clearing)) takeRandomCard(c, x, { zone: 'hand', seat: to });
  },
};

export const spies = hireling({
  id: 'spies',
  pieces: warriors(6),
  setup: 'spies.setup',
  frames: { 'spies.setup': setup, 'spies.act': act },
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options: () => [start('act', 'place 2, then battle or steal')],
        use: (c, self) => c.push('spies.act', 'place', { seat: ownSeat(self) }),
      },
    },
  ],
});

export const sentries = hireling({
  id: 'sentries',
  controls: [
    {
      extraHits: (g, { seat }, b) =>
        piecesAt(g, b.at, seat).some((p) => p.kind !== 'warrior')
          ? { name: 'Raven Sentries', count: 1 }
          : null,
    },
  ],
});
