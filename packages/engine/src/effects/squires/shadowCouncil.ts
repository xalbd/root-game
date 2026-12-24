import type { Option } from '../../core/decisions.ts';
import { playerIn } from '../../core/decisions.ts';
import type { EffectModule, Game } from '../../core/module.ts';
import type { CardId, ClearingId, Seat } from '../../core/types.ts';
import {
  askForCard,
  battleOptions,
  handOf,
  matchesClearing,
  placeName,
  seatOf,
  spend,
  startBattle,
  subjectCard,
  suitsOf,
  takeFromPlay,
} from '../../kit.ts';
import { cardOf, seatOptions, targetOf } from '../shared.ts';

const FRAME = 'shadow-council';
type Plot = { seat: Seat; card: CardId; attacker?: Seat; defender?: Seat; at?: ClearingId };

/** Battles that this seat could be forced into, where the owner of the card has something to spend. */
const fightsOf = (g: Game, seat: Seat, attacker: Seat): Option[] =>
  battleOptions(g, attacker, (at) => handOf(g, seat).some((card) => matchesClearing(g, card, at)), seat);

/** "A player", so its owner can also force themselves. */
export const shadowCouncil: EffectModule = {
  id: FRAME,
  frames: {
    [FRAME]: {
      enter(c, f) {
        const { seat, card, attacker, defender, at } = f.data as Plot;
        const ask = { seat, kind: FRAME, lawRef: '4.1.3', unavailable: [] };
        if (f.step === 'return') {
          c.pop();
          if (seatOf(c, seat).play.includes(card)) takeFromPlay(c, seat, card);
          return;
        }
        if (attacker === undefined) {
          const able = [...c.s.seats.keys()].filter((x) => fightsOf(c, seat, x).length > 0);
          if (able.length === 0) return c.pop();
          return c.ask({
            ...ask,
            prompt: 'Shadow Council: who has to attack?',
            options: seatOptions(able, 'Force to attack:'),
          });
        }
        if (defender === undefined || at === undefined) {
          const isOwn = attacker === seat;
          return c.ask({
            ...ask,
            prompt: isOwn
              ? 'Whom do you attack, and where?'
              : `Whom does ${playerIn(attacker)} attack, and where?`,
            options: [
              ...fightsOf(c, seat, attacker).map(({ battle, ...o }) =>
                isOwn || !battle
                  ? { ...o, ...(battle && { battle }) }
                  : { ...o, action: 'force', label: 'Make them attack', battle: { ...battle, attacker } },
              ),
              { id: 'back', action: 'back', label: 'Choose another attacker' },
            ],
          });
        }
        askForCard(c, {
          ...ask,
          prompt: `Shadow Council: spend a card that matches ${placeName(c, at)}.`,
          action: 'spend',
          verb: 'Spend',
          to: { zone: 'discard' },
          fits: (x) => matchesClearing(c, x, at),
        });
      },
      answer(c, f, _d, o) {
        const { seat, card, attacker, defender, at } = f.data as Plot;
        if (o.action === 'back') return c.goto('ask', { seat, card } satisfies Plot);
        if (attacker === undefined)
          return c.goto('ask', { seat, card, attacker: targetOf(o) } satisfies Plot);
        if (defender === undefined || at === undefined) {
          if (o.to?.at !== 'clearing') throw new Error(`${o.id} is not a battle`);
          const chosen = { seat, card, attacker, defender: targetOf(o), at: o.to.clearing } satisfies Plot;
          return c.goto('ask', chosen);
        }
        c.goto('return');
        spend(c, seat, subjectCard(o), suitsOf(c, at));
        startBattle(c, attacker, defender, at);
      },
    },
  },
  hooks: {
    phaseAction: {
      phase: 'birdsong',
      at: 'start',
      must: true,
      // Only what everybody knows. Without a card that matches, nothing happens.
      options: (g, { seat }) =>
        handOf(g, seat).length > 0 &&
        [...g.s.seats.keys()].some((x) => battleOptions(g, x, undefined, null).length > 0)
          ? [{ id: 'use', action: 'use', label: 'Spend a card to force a player to battle' }]
          : [],
      use: (c, self) => c.push(FRAME, 'ask', { seat: self.seat, card: cardOf(self) } satisfies Plot),
    },
  },
};
