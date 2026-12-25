import type { Option } from '../../core/decisions.ts';
import { isHireling } from '../../core/hirelings.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { consequence, drawAndDiscard, helperNote, spend } from '../../rules/cards.ts';
import { seatOf } from '../../rules/hooks.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import {
  canPlace,
  clearingsOf,
  forestsAt,
  handOf,
  inSupply,
  matchesClearing,
  suitsOf,
} from '../../rules/queries.ts';
import { score } from '../../rules/score.ts';
import { type Choices, orElse, unavailable } from '../choices.ts';
import {
  acclaimedPlaces,
  allSpent,
  mostHeld,
  placeSkunks,
  pointsFor,
  prisonerCount,
  prisonersIn,
  readyItems,
  say,
} from './state.ts';

const LAW = { protect: '18.6.2', ease: '18.6.3', draw: '18.6.4' };

/** Law 18.6. Each step names the next one. */
export const evening: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    switch (f.step) {
      case 'start':
        c.goto('protect', []);
        return score(c, [
          { seat, points: pointsFor(prisonerCount(c, seat)), reason: 'prisoners' },
          { seat, points: pointsFor(acclaimedPlaces(c, seat).length), reason: 'acclaim' },
        ]);
      case 'protect':
        return protect(c, seat, f.data as ClearingId[]);
      case 'ease':
        return takeItEasy(c, seat);
      default:
        c.pop();
        return drawAndDiscard(c, seat, 1, LAW.draw);
    }
  },
  answer(c, f, { seat }, o, param) {
    if (f.step === 'ease') {
      c.goto('draw');
      if (o.target === undefined) throw new Error(`${o.id} is nobody`);
      return c.push('knaves.release', 'ask', { who: o.target, seat });
    }
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return c.goto('ease');
    if (o.to?.at !== 'clearing' || !o.card) throw new Error(`${o.id} protects nobody`);
    const at = o.to.clearing;
    c.goto('protect', [...(f.data as ClearingId[]), at]);
    c.emit({ type: 'named', seat, name: 'Protect the Weak' });
    spend(c, seat, o.card, suitsOf(c, at));
    placeSkunks(c, seat, o.to);
  },
};

function protect(c: Ctx, seat: Seat, done: ClearingId[]) {
  const shared = sharedActions(c, seat);
  const own = protections(c, seat, done);
  const isOver = acclaimedPlaces(c, seat).length === done.length || inSupply(c, seat, 'warrior') === 0;
  // Everyone can see whether there is anything to do.
  if (shared.options.length === 0 && (isOver || handOf(c, seat).length === 0)) return c.goto('ease');
  c.ask({
    seat,
    kind: 'turn.action',
    lawRef: LAW.protect,
    prompt: 'Spend cards to place a Skunk at acclaim of their suit, once at each, or go on.',
    options: [...own.options, ...shared.options, { id: 'end', action: 'end', label: 'End turn' }],
    unavailable: [...own.unavailable, ...shared.unavailable],
  });
}
function protections(g: Game, seat: Seat, done: ClearingId[]): Choices {
  const no = (reason: string) => unavailable('protect', reason, LAW.protect);
  if (inSupply(g, seat, 'warrior') === 0) return no('You have no Skunks left in your supply.');
  const places = acclaimedPlaces(g, seat).filter(
    (at) => !done.includes(at) && canPlace(g, seat, 'warrior', at),
  );
  const options = places.flatMap((at) =>
    handOf(g, seat)
      .filter((card) => matchesClearing(g, card, at))
      .map(
        (card): Option => ({
          id: `protect:${at}:${card}`,
          action: 'protect',
          label: 'Place a Skunk',
          subject: { type: 'warrior', seat },
          from: { at: 'supply', seat },
          to: inClearing(at),
          card,
          ...consequence(helperNote(g, seat, card, suitsOf(g, at))),
        }),
      ),
  );
  return orElse(options, () =>
    no(
      places.length === 0
        ? 'You have no acclaim left to spend a card at.'
        : 'You have no card that matches your acclaim.',
    ),
  );
}

/** Law 18.6.3. */
function takeItEasy(c: Ctx, seat: Seat) {
  c.goto('draw');
  if (!allSpent(c, seat)) return;
  say(c, seat, { type: 'tookItEasy' });
  const ready = readyItems(c, seat).map((x) => x.id);
  const ids = seatOf(c, seat)
    .items.map((x) => x.id)
    .filter((id) => !ready.includes(id));
  if (ids.length > 0) c.emit({ type: 'itemsChanged', seat, ids, exhausted: false });
  const [first, ...others] = mostHeld(c, seat);
  if (first === undefined) return;
  if (others.length === 0) return c.push('knaves.release', 'ask', { who: first, seat });
  c.goto('ease');
  c.ask({
    seat,
    kind: 'knaves.tie',
    lawRef: LAW.ease,
    prompt: 'Several players have the most prisoners. Choose who may free theirs around one clearing.',
    options: [first, ...others].map((target) => ({
      id: `release:${target}`,
      action: 'release',
      label: 'Release warriors of',
      target,
    })),
    unavailable: [],
  });
}

/** The enemy with the most prisoners gets some of them back. */
export const release: FrameHandler = {
  enter(c, f) {
    const { who, seat } = f.data as { who: Seat; seat: Seat };
    const options = clearingsOf(c).flatMap((at): Option[] => {
      const n = freedAt(c, seat, who, at).reduce((sum, x) => sum + x.count, 0);
      if (n === 0 || !canPlace(c, who, 'warrior', at)) return [];
      return [
        {
          id: `free:${at}`,
          action: 'free',
          label: n === 1 ? 'Free 1 warrior' : `Free ${n} warriors`,
          subject: { type: 'warrior', seat: who },
          to: inClearing(at),
          note: `${n}`,
        },
      ];
    });
    if (options.length === 0) return c.pop();
    c.ask({
      seat: who,
      kind: 'knaves.release',
      lawRef: LAW.ease,
      prompt: `Choose a clearing. All ${isHireling(c.s, who) ? 'their' : 'your'} warriors held prisoner in forests next to it go there.`,
      options: [...options, { id: 'decline', action: 'decline', label: 'Leave them there' }],
      unavailable: [],
    });
  },
  answer(c, f, { seat: who }, o) {
    c.pop();
    if (o.to?.at !== 'clearing') return;
    const at = o.to.clearing;
    const freed = freedAt(c, (f.data as { seat: Seat }).seat, who, at);
    for (const { forest, count } of freed)
      c.emit({ type: 'warriorsCamped', seat: who, name: 'warrior', forest, count: -count });
    placePieces(
      c,
      who,
      'warrior',
      at,
      freed.reduce((n, x) => n + x.count, 0),
    );
  },
};
const freedAt = (g: Game, seat: Seat, who: Seat, at: ClearingId) =>
  forestsAt(g, at).flatMap((forest) =>
    prisonersIn(g, seat, forest)
      .filter((p) => p.seat === who)
      .map(({ count }) => ({ forest, count })),
  );
