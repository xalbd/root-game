import type { Option } from '../../core/decisions.ts';
import type { EffectModule, Game } from '../../core/module.ts';
import type { CardId, ClearingId, Seat } from '../../core/types.ts';
import {
  askForCard,
  canPlace,
  clearingsFor,
  enemiesOf,
  getCard,
  giveCard,
  handOf,
  inClearing,
  inSupply,
  isPresent,
  placePieces,
  seatOf,
  subjectCard,
  takeFromPlay,
} from '../../kit.ts';
import { targetOf } from '../shared.ts';

const RUFFLERS = 'feather-rufflers';
const places = (g: Game, seat: Seat): ClearingId[] =>
  inSupply(g, seat, 'warrior') === 0
    ? []
    : clearingsFor(g, seat).filter((at) => isPresent(g, at, seat) && canPlace(g, seat, 'warrior', at));

export const featherRufflers: EffectModule = {
  id: RUFFLERS,
  craft: (c, { seat }) => c.push(RUFFLERS, 'ask', { seat }),
  frames: {
    [RUFFLERS]: {
      enter(c, f) {
        const { seat } = f.data as { seat: Seat };
        const options = places(c, seat).map(
          (at): Option => ({
            id: `place:${at}`,
            action: 'place',
            label: 'Place 2 warriors',
            subject: { type: 'warrior', seat },
            from: { at: 'supply', seat },
            to: inClearing(at),
          }),
        );
        if (options.length === 0) return c.pop();
        c.ask({
          seat,
          kind: RUFFLERS,
          lawRef: '4.1.2',
          prompt: 'Feather Rufflers: place two warriors in a clearing with your pieces.',
          options,
          unavailable: [],
        });
      },
      answer(c, _f, { seat }, o) {
        if (o.to?.at !== 'clearing') throw new Error(`${o.id} is nowhere`);
        c.pop();
        placePieces(c, seat, 'warrior', o.to.clearing, 2);
      },
    },
  },
};

const SPIES = 'spy-network';
type Theft = { seat: Seat; from?: Seat; card?: CardId };
const loot = (g: Game, seat: Seat): Option[] =>
  enemiesOf(g, seat).flatMap((target) =>
    seatOf(g, target)
      // An activated dominance card isn't crafted.
      .play.filter((card) => getCard(card).kind === 'effect')
      .map(
        (card): Option => ({
          id: `take:${card}`,
          action: 'take',
          label: `Take ${getCard(card).name} from`,
          subject: { type: 'card', card },
          from: { at: 'play', seat: target },
          to: { at: 'hand', seat },
          target,
        }),
      ),
  );

/** It asks for the crafted card first, so that they know what theirs is given for. */
export const spyNetwork: EffectModule = {
  id: SPIES,
  reshuffles: true,
  craft: (c, { seat }) => c.push(SPIES, 'ask', { seat } satisfies Theft),
  frames: {
    [SPIES]: {
      enter(c, f) {
        const { seat, from, card } = f.data as Theft;
        if (from !== undefined && card !== undefined) {
          askForCard(c, {
            seat,
            kind: SPIES,
            lawRef: '4.1.2',
            prompt: `Spy Network: which card do you give for ${getCard(card).name}?`,
            action: 'give',
            verb: 'Give',
            to: { zone: 'hand', seat: from },
            fits: () => true,
          });
          return;
        }
        const options = handOf(c, seat).length > 0 ? loot(c, seat) : [];
        if (options.length === 0) return c.pop();
        c.ask({
          seat,
          kind: SPIES,
          lawRef: '4.1.2',
          prompt: 'Spy Network: take which crafted card? You give its owner a card for it.',
          options,
          unavailable: [],
        });
      },
      answer(c, f, _d, o) {
        const { seat, from, card } = f.data as Theft;
        if (from === undefined || card === undefined)
          return c.goto('ask', { seat, from: targetOf(o), card: subjectCard(o) } satisfies Theft);
        c.pop();
        giveCard(c, seat, subjectCard(o), { zone: 'hand', seat: from });
        takeFromPlay(c, from, card, seat);
      },
    },
  },
};
