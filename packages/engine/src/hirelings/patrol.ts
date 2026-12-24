import type { FrameHandler } from '../core/module.ts';
import type { ClearingId, Seat } from '../core/types.ts';
import { ASKED_ANYWAY, askForCard, spend, subjectCard } from '../rules/cards.ts';
import type { SettingUp } from '../rules/hirelings.ts';
import { seatOf } from '../rules/hooks.ts';
import { battleIn } from '../rules/inBattle.ts';
import { areBack, inClearing, placePieces } from '../rules/pieces.ts';
import {
  canPlace,
  clearingsOf,
  handOf,
  inSupply,
  isPresent,
  matchesClearing,
  placeName,
  suitsOf,
} from '../rules/queries.ts';
import { dataOf, hireling, ownSeat, placesWith, start, warriors } from './base.ts';
import { moveThenBattle } from './frames.ts';

export const patrol = hireling({
  id: 'patrol',
  pieces: warriors(12),
  setup: 'patrol.setup',
  frames: {
    'patrol.setup': {
      enter(c, f) {
        const { seat } = dataOf<SettingUp>(f);
        c.pop();
        for (const at of clearingsOf(c)) placePieces(c, seat, 'warrior', at);
      },
    },
    'patrol.wounded': {
      enter(c, f) {
        c.pop();
        c.emit({ type: 'warriorsBoxed', seat: dataOf<{ seat: Seat }>(f).seat, count: 1 });
      },
    },
  },
  hooks: {
    onRemoved: (_g, { seat }, { pieces }) =>
      pieces.some((p) => p.seat === seat)
        ? [
            {
              because: seat,
              kind: 'patrol.wounded',
              step: 'place',
              data: { seat },
              label: 'A Patrol warrior goes on the card',
              independent: true,
            },
          ]
        : [],
  },
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options(g, self) {
          const seat = ownSeat(self);
          const places = placesWith(g, seat);
          const { boxed } = seatOf(g, seat);
          if (places.length === 0) return [];
          return [
            start('act', 'move and battle'),
            ...(boxed > 0 ? places.filter((at) => canPlace(g, seat, 'warrior', at)) : []).map((at) => ({
              id: `muster:${at}`,
              action: 'muster',
              label: `place ${boxed} from the card`,
              subject: { type: 'warrior' as const, seat },
              from: { at: 'supply' as const, seat },
              to: inClearing(at),
            })),
          ];
        },
        use(c, self, o) {
          const seat = ownSeat(self);
          if (o.to?.at !== 'clearing') return moveThenBattle(c, seat);
          const { boxed } = seatOf(c, seat);
          c.emit({ type: 'warriorsBoxed', seat, count: -boxed });
          placePieces(c, seat, 'warrior', o.to.clearing, boxed);
        },
      },
    },
  ],
});

type Wounded = { at: ClearingId; count: number };
type Heal = { seat: Seat; wounded: Wounded[]; removal: number };
const heal: FrameHandler = {
  enter(c, f) {
    const { seat, wounded, removal } = dataOf<Heal>(f);
    const [now] = wounded;
    if (!now || areBack(c, seat, removal) || inSupply(c, seat, 'warrior') === 0) return c.pop();
    const places = shelters(c, seat);
    if (places.length === 0) return c.pop();
    const them = now.count === 1 ? 'the warrior' : `the ${now.count} warriors`;
    if (f.step === 'place') {
      return c.ask({
        seat,
        kind: 'physicians.place',
        lawRef: '22.2',
        prompt: `Choose a clearing with your pieces for ${them}.`,
        options: places.map((at) => ({
          id: `heal:${at}`,
          action: 'heal',
          label: 'Place them here',
          subject: { type: 'warrior', seat },
          from: { at: 'supply', seat },
          to: inClearing(at),
        })),
        unavailable: [],
      });
    }
    const suits = suitsOf(c, now.at).join(' or ');
    const asked = askForCard(c, {
      seat,
      kind: 'physicians.card',
      lawRef: '22.2',
      prompt: `Feline Physicians: spend a ${suits} or bird card to save ${them} you just lost in ${placeName(c, now.at)}?`,
      action: 'heal',
      verb: 'Spend',
      to: { zone: 'discard' },
      fits: (card) => matchesClearing(c, card, now.at),
      decline: 'Leave them in the supply',
      none: `You have no ${suits} or bird card for the Feline Physicians. ${ASKED_ANYWAY}`,
    });
    if (!asked) c.pop();
  },
  answer(c, f, _d, o) {
    const data = dataOf<Heal>(f);
    const { seat, removal } = data;
    const [now, ...later] = data.wounded;
    if (!now) return c.pop();
    if (f.step === 'card' && o.action === 'heal') {
      c.goto('place');
      return spend(c, seat, subjectCard(o), suitsOf(c, now.at));
    }
    c.goto('card', { ...data, wounded: later } satisfies Heal);
    if (o.to?.at !== 'clearing') return;
    c.emit({ type: 'named', seat, name: 'Feline Physicians' });
    placePieces(c, seat, 'warrior', o.to.clearing, now.count);
    if (later.length === 0) c.emit({ type: 'warriorsReturned', seat, removal });
  },
};
const shelters = (g: Parameters<typeof clearingsOf>[0], seat: Seat) =>
  clearingsOf(g).filter((at) => isPresent(g, at, seat) && canPlace(g, seat, 'warrior', at));

export const physicians = hireling({
  id: 'physicians',
  frames: { 'physicians.heal': heal },
  controls: [
    {
      onRemoved(g, { seat }, { pieces, cause, id }) {
        const lost = pieces.filter((p) => p.seat === seat && p.name === 'warrior' && p.kind === 'warrior');
        if (lost.length === 0 || (handOf(g, seat).length === 0 && cause !== 'cost')) return [];
        // Those that somebody else keeps don't go to the supply (10.2.3).
        const { hooks } = g.rules.factions[seatOf(g, seat).faction] ?? {};
        if (cause === 'battle' && hooks?.keepsFallen && battleIn(g)?.defender === seat) return [];
        const wounded = [...Map.groupBy(lost, (p) => p.at)].map(
          ([at, groups]): Wounded => ({ at, count: groups.reduce((n, p) => n + p.count, 0) }),
        );
        return [
          {
            because: seat,
            kind: 'physicians.heal',
            step: 'card',
            data: { seat, wounded, removal: id } satisfies Heal,
            label: 'Feline Physicians (warriors may come back)',
          },
        ];
      },
    },
  ],
});
