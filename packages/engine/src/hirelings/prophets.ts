import { getCard } from '../content/index.ts';
import { type Option, playerIn } from '../core/decisions.ts';
import type { MovedGroup } from '../core/events.ts';
import type { FrameHandler, Game } from '../core/module.ts';
import type { CardId, CardSuit, ClearingId, Seat } from '../core/types.ts';
import { battleOptions, takeBattle } from '../rules/actions.ts';
import { type Hired, placeAmong, type SettingUp } from '../rules/hirelings.ts';
import { factionOf } from '../rules/hooks.ts';
import { inClearing, movePieces, placePieces } from '../rules/pieces.ts';
import {
  canPlace,
  championsAt,
  at as clearing,
  clearingsOf,
  controllerIn,
  followersAt,
  hasPawnAt,
  inSupply,
  isScorched,
  mayMove,
  stepsFrom,
  warriorsAt,
  whatForbidsLeaving,
} from '../rules/queries.ts';
import { dataOf, hireling, ownSeat, placesWith, start, warriors } from './base.ts';

const LAW = '22.2';
const ONE = { warrior: 1 };

/** As many as a player can move from here: all their warriors and their pawn, but no warlord (14.2.2). */
function movers(g: Game, seat: Seat, from: ClearingId): MovedGroup[] {
  const count = followersAt(g, from, seat);
  const named = factionOf(g, seat).champions?.staysPut ? [] : championsAt(g, from, seat);
  return [
    ...(count > 0 ? [{ seat, kind: 'warrior' as const, count }] : []),
    ...named.map((name) => ({ seat, kind: 'warrior' as const, count: 1, name })),
    ...(hasPawnAt(g, from, seat) ? [{ seat, kind: 'pawn' as const, count: 1 }] : []),
  ];
}
/** They are forced, so it has to be a move they could make (1.5.5). A pawn needs no rule (9.2.3). */
const marches = (g: Game, seat: Seat, from: ClearingId): Option[] => {
  const pieces = movers(g, seat, from);
  if (pieces.length === 0) return [];
  const isPawn = pieces.some((p) => p.kind === 'pawn');
  return stepsFrom(g, from, seat)
    .filter((to) =>
      isPawn ? !isScorched(g, to) && !whatForbidsLeaving(g, seat, from) : mayMove(g, seat, from, to),
    )
    .map((to) => ({
      id: `march:${from}:${seat}:${to}`,
      action: 'drive',
      label: 'Send away',
      subject: isPawn ? { type: 'pawn', seat } : { type: 'warrior', seat },
      from: inClearing(from),
      to: inClearing(to),
      target: seat,
    }));
};
/** `by` chooses, and may choose themselves. */
const fights = (g: Game, seat: Seat, at: ClearingId, by: Seat | null): Option[] =>
  battleOptions(g, seat, (x) => x === at).map((o) => ({
    ...o,
    id: `preach:${seat}:${o.id}`,
    label: seat === by ? 'Attack' : `Make ${playerIn(seat)} attack`,
    ...(o.battle && { battle: { ...o.battle, attacker: seat } }),
  }));
const forced = (g: Game, seat: Seat): Option[] =>
  placesWith(g, seat).flatMap((at) =>
    [...g.s.seats.keys()].flatMap((x) => [...fights(g, x, at, controllerIn(g, seat)), ...marches(g, x, at)]),
  );
const attackerOf = (o: Option) => Number(o.id.split(':')[1]);
/** Names whoever has to do it, if it can only be one player. */
function sermon(options: Option[], by: Seat | null): string {
  const canMove = options.some((o) => o.action === 'drive');
  const canFight = options.some((o) => o.action !== 'drive');
  const [victim, ...others] = new Set(options.map((o) => (o.action === 'drive' ? o.target : attackerOf(o))));
  if (victim === undefined || others.length > 0)
    return `Choose a player with pieces at a Prophet. Make them ${[...(canFight ? ['battle there'] : []), ...(canMove ? ['move away'] : [])].join(', or ')}.`;
  if (victim === by) {
    if (!canFight) return 'Move your pieces away from a Prophet.';
    return `Battle with your own pieces at a Prophet${canMove ? ', or move them away' : ''}.`;
  }
  const who = playerIn(victim);
  if (!canFight) return `Make ${who} move away from a Prophet.`;
  return `Make ${who} battle at a Prophet${canMove ? ', or move away from there' : ''}.`;
}
const newPlaces = (g: Game, seat: Seat) =>
  inSupply(g, seat, 'warrior') > 0
    ? clearingsOf(g).filter((at) => warriorsAt(g, at, seat) === 0 && canPlace(g, seat, 'warrior', at))
    : [];

type Sermon = { seat: Seat; victim?: Seat; at?: ClearingId };
const preach: FrameHandler = {
  enter(c, f) {
    const { seat, victim, at } = dataOf<Sermon>(f);
    if (f.step === 'follow') {
      const options =
        victim !== undefined && at !== undefined ? fights(c, victim, at, controllerIn(c, seat)) : [];
      if (options.length === 0) return c.pop();
      return c.ask({
        seat,
        kind: 'hirelings.battle',
        lawRef: LAW,
        prompt:
          victim === controllerIn(c, seat)
            ? 'Battle there too?'
            : `Make ${playerIn(victim ?? seat)} battle there too?`,
        options: [...options, { id: 'done', action: 'done', label: 'No battle' }],
        unavailable: [],
      });
    }
    const options = forced(c, seat);
    if (options.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'prophets.preach',
      lawRef: LAW,
      prompt: sermon(options, controllerIn(c, seat)),
      options: [...options],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o) {
    if (o.action === 'done') return c.pop();
    if (o.action !== 'drive') {
      c.pop();
      return takeBattle(c, attackerOf(o), o);
    }
    if (o.from?.at !== 'clearing' || o.to?.at !== 'clearing' || o.target === undefined)
      throw new Error(`${o.id} is not a move`);
    c.goto('follow', { seat, victim: o.target, at: o.to.clearing } satisfies Sermon);
    movePieces(c, { actor: seat, from: o.from, to: o.to, pieces: movers(c, o.target, o.from.clearing) });
  },
};

export const prophets = hireling({
  id: 'prophets',
  pieces: warriors(4),
  setup: 'prophets.setup',
  whenHired: 'prophets.hired',
  frames: {
    'prophets.setup': {
      enter(c, f) {
        const { seat } = dataOf<SettingUp>(f);
        c.pop();
        for (const at of clearingsOf(c)) if (clearing(c, at).ruin) placePieces(c, seat, 'warrior', at);
      },
    },
    'prophets.hired': {
      enter(c, f) {
        const { seat } = dataOf<Hired>(f);
        c.pop();
        if (placesWith(c, seat).length > 0) return;
        const prompt = 'Place a Prophet warrior in any clearing.';
        placeAmong(c, { by: seat, hireling: seat, group: ONE, among: clearingsOf(c), times: 1, prompt });
      },
    },
    'prophets.preach': preach,
  },
  controls: [
    {
      phaseAction: {
        phase: 'daylight',
        at: 'any',
        options(g, self) {
          const seat = ownSeat(self);
          return [
            ...(forced(g, seat).length > 0 ? [start('preach', 'force a player to battle or move')] : []),
            ...(newPlaces(g, seat).length > 0 ? [start('spread', 'place a Prophet warrior')] : []),
          ];
        },
        use(c, self, o) {
          const seat = ownSeat(self);
          if (o.id === 'preach') return c.push('prophets.preach', 'choose', { seat } satisfies Sermon);
          const prompt = 'Place a Prophet warrior in a clearing without one.';
          placeAmong(c, {
            by: seat,
            hireling: seat,
            group: ONE,
            among: newPlaces(c, seat),
            times: 1,
            prompt,
          });
        },
      },
    },
  ],
});

const TOP = 5;
/** Birds are a suit of their own here. */
function mostCommon(g: Game): CardId[] {
  const cards = g.s.discard.slice(-TOP);
  const suits = Map.groupBy(cards, (card): CardSuit => getCard(card).suit);
  const most = Math.max(0, ...[...suits.values()].map((x) => x.length));
  return cards.filter(
    (card) => suits.get(getCard(card).suit)?.length === most && getCard(card).kind !== 'ambush',
  );
}
export const envoys = hireling({
  id: 'envoys',
  controls: [
    {
      phaseAction: {
        phase: 'birdsong',
        at: 'start',
        options: (g, { seat }) =>
          mostCommon(g).map(
            (card): Option => ({
              id: card,
              action: 'take',
              label: `take ${getCard(card).name}`,
              subject: { type: 'card', card },
              from: { at: 'discard' },
              to: { at: 'hand', seat },
            }),
          ),
        use: (c, { seat }, o) =>
          c.emit({ type: 'cardMoved', card: o.id, from: { zone: 'discard' }, to: { zone: 'hand', seat } }),
      },
    },
  ],
});
