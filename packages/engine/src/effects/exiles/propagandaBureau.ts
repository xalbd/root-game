import type { Option } from '../../core/decisions.ts';
import type { EffectModule, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import {
  askForCard,
  canPlace,
  clearingsOf,
  enemiesOf,
  handOf,
  inClearing,
  inSupply,
  matchesClearing,
  mayChange,
  placeName,
  placePieces,
  removePieces,
  replaceableAt,
  spend,
  subjectCard,
  suitsOf,
} from '../../kit.ts';
import { targetOf } from '../shared.ts';

const FRAME = 'propaganda-bureau';
type Swayed = { seat: Seat; target: Seat; at: ClearingId };

/** Law 21.23: both steps must be possible. */
const places = (g: Game, seat: Seat): ClearingId[] =>
  inSupply(g, seat, 'warrior') === 0
    ? []
    : clearingsOf(g).filter(
        (at) =>
          mayChange(g, seat, at) &&
          canPlace(g, seat, 'warrior', at) &&
          handOf(g, seat).some((card) => matchesClearing(g, card, at)),
      );

export const propagandaBureau: EffectModule = {
  id: FRAME,
  frames: {
    [FRAME]: {
      enter(c, f) {
        const { seat, at } = f.data as Swayed;
        if (f.step === 'place') {
          c.pop();
          placePieces(c, seat, 'warrior', at);
          return;
        }
        askForCard(c, {
          seat,
          kind: FRAME,
          lawRef: '21.23',
          prompt: `Propaganda Bureau: spend a card that matches ${placeName(c, at)}.`,
          action: 'spend',
          verb: 'Spend',
          to: { zone: 'discard' },
          fits: (card) => matchesClearing(c, card, at),
        });
      },
      answer(c, f, _d, o) {
        const { seat, target, at } = f.data as Swayed;
        c.goto('place');
        spend(c, seat, subjectCard(o), suitsOf(c, at));
        removePieces(c, 'effect', [
          { seat: target, kind: 'warrior', name: 'warrior', count: 1, at, by: seat, replaced: true },
        ]);
      },
    },
  },
  hooks: {
    phaseAction: {
      phase: 'daylight',
      at: 'any',
      // Everybody is asked in Daylight anyway, so a missing card tells nothing.
      options: (g, { seat }) =>
        places(g, seat).flatMap((at) =>
          enemiesOf(g, seat)
            .filter((target) => replaceableAt(g, at, target).some((p) => p.kind === 'warrior'))
            .map(
              (target): Option => ({
                id: `${at}:${target}`,
                action: 'use',
                label: 'Replace a warrior of',
                subject: { type: 'warrior', seat: target },
                from: inClearing(at),
                to: { at: 'supply', seat: target },
                target,
              }),
            ),
        ),
      use(c, { seat }, o) {
        if (o.from?.at !== 'clearing') throw new Error(`${o.id} is nowhere`);
        c.push(FRAME, 'pay', { seat, target: targetOf(o), at: o.from.clearing } satisfies Swayed);
      },
    },
  },
};
