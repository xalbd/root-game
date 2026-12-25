import type { FrameHandler, Game } from '../core/module.ts';
import type { ClearingId, Seat, Suit } from '../core/types.ts';
import { ASKED_ANYWAY, cardOptions, spend, subjectCard } from '../rules/cards.ts';
import { type Hired, placeAmong, type SettingUp } from '../rules/hirelings.ts';
import { factionOf } from '../rules/hooks.ts';
import { enemyPiecesAt, inClearing, placePieces, removeAllEnemies, removePieces } from '../rules/pieces.ts';
import { canPlace, clearingsOf, handOf, inSupply, matchesClearing, suitsOf } from '../rules/queries.ts';
import { dataOf, hireling, ownSeat, placesWith, start, warriors } from './base.ts';

const DIE: readonly Suit[] = ['fox', 'fox', 'rabbit', 'rabbit', 'mouse', 'mouse'];
export type UprisingEvent = { type: 'rolled'; suit: Suit };
const matching = (g: Game, suit: Suit) => clearingsOf(g).filter((at) => suitsOf(g, at).includes(suit));

type Rolling = { seat: Seat; by: Seat; left: number };
/** Roll the die, and place a warrior in a clearing of that suit. */
const gather: FrameHandler = {
  enter(c, f) {
    const { seat, by, left } = dataOf<Rolling>(f);
    if (left === 0) return c.pop();
    c.goto('roll', { seat, by, left: left - 1 } satisfies Rolling);
    const suit = roll(c, seat);
    placeAmong(c, {
      by,
      hireling: seat,
      group: { warrior: 1 },
      among: matching(c, suit),
      times: 1,
      prompt: `The die shows a ${suit}. Place an Uprising warrior in a ${suit} clearing.`,
    });
  },
};
function roll(c: Parameters<FrameHandler['enter']>[0], seat: Seat): Suit {
  const suit = DIE[c.random(DIE.length)] as Suit;
  c.emit({ type: 'faction', seat, event: { type: 'rolled', suit } satisfies UprisingEvent });
  return suit;
}

/** Without its own warrior, which goes as well. */
function toll(g: Game, seat: Seat, at: ClearingId): string {
  const count = enemyPiecesAt(g, seat, at).reduce((n, p) => n + p.count, 0);
  return count === 0 ? 'removes no enemies' : `removes ${count} ${count === 1 ? 'piece' : 'pieces'}`;
}
type Revolt = { seat: Seat; suit?: Suit };
const act: FrameHandler = {
  enter(c, f) {
    const { seat, suit } = dataOf<Revolt>(f);
    if (suit === undefined) return c.goto('choose', { seat, suit: roll(c, seat) } satisfies Revolt);
    const places = matching(c, suit);
    const revolts = places.filter((at) => placesWith(c, seat).includes(at));
    const room =
      inSupply(c, seat, 'warrior') > 0 ? places.filter((at) => canPlace(c, seat, 'warrior', at)) : [];
    if (revolts.length + room.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'uprising.act',
      lawRef: '22.2',
      prompt: `The die shows a ${suit}. Place a warrior, or remove one along with all enemies in its clearing.`,
      options: [
        ...revolts.map((at) => ({
          id: `revolt:${at}`,
          action: 'revolt',
          label: 'Revolt',
          note: toll(c, seat, at),
          to: inClearing(at),
        })),
        ...room.map((at) => ({
          id: `place:${at}`,
          action: 'place',
          label: 'Place a warrior',
          subject: { type: 'warrior' as const, seat },
          from: { at: 'supply' as const, seat },
          to: inClearing(at),
        })),
      ],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    c.pop();
    if (o.to?.at !== 'clearing') throw new Error(`${o.id} is nowhere`);
    const at: ClearingId = o.to.clearing;
    if (o.action === 'place') {
      placePieces(c, seat, 'warrior', at);
      return;
    }
    removePieces(c, 'cost', [{ seat, kind: 'warrior', name: 'warrior', count: 1, at, by: seat }]);
    removeAllEnemies(c, seat, [at]);
  },
};

export const uprising = hireling({
  id: 'uprising',
  pieces: warriors(4),
  setup: 'uprising.setup',
  whenHired: 'uprising.hired',
  evolve: () => {},
  redact: (e) => e,
  reveals: () => true,
  frames: {
    'uprising.setup': {
      enter(c, f) {
        const { seat, by } = dataOf<SettingUp>(f);
        c.pop();
        c.push('uprising.gather', 'roll', { seat, by, left: 2 } satisfies Rolling);
      },
    },
    'uprising.hired': {
      enter(c, f) {
        const { seat } = dataOf<Hired>(f);
        c.pop();
        if (placesWith(c, seat).length === 0)
          c.push('uprising.gather', 'roll', { seat, by: seat, left: 1 } satisfies Rolling);
      },
    },
    'uprising.gather': gather,
    'uprising.act': act,
  },
  hooks: { tollToBattle: 'Spring Uprising' },
  controls: [
    {
      phaseAction: {
        phase: 'birdsong',
        at: 'start',
        must: true,
        options: () => [start('roll', 'roll the uprising die')],
        use: (c, self) => c.push('uprising.act', 'roll', { seat: ownSeat(self) } satisfies Revolt),
      },
    },
  ],
});

/** The cards that they could spend are only theirs to know, so they are asked whenever they have any. */
export const scouts = hireling({
  id: 'scouts',
  controls: [
    {
      battleAction: {
        when: 'beforeRoll',
        side: 'defender',
        options: (g, { seat }, b) =>
          cardOptions(
            handOf(g, seat).filter((card) => matchesClearing(g, card, b.at)),
            'use',
            'use the higher roll by spending',
            { zone: 'hand', seat },
            { zone: 'discard' },
          ),
        askedAnyway(g, { seat }, b) {
          const hand = handOf(g, seat);
          if (hand.length === 0 || factionOf(g, seat).openHand) return null;
          if (hand.some((card) => matchesClearing(g, card, b.at))) return null;
          const suits = suitsOf(g, b.at).join(' or ');
          return `You have no ${suits} or bird card for the Rabbit Scouts. ${ASKED_ANYWAY}`;
        },
        use(c, { seat }, b, o) {
          b.highRoll = 'Rabbit Scouts';
          spend(c, seat, subjectCard(o), suitsOf(c, b.at));
        },
      },
    },
  ],
});
