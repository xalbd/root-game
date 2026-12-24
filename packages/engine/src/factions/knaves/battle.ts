import type { RemovedGroup } from '../../core/events.ts';
import {
  type Battle,
  type Ctx,
  clearingAt,
  type Diversion,
  type Fled,
  type FrameHandler,
  type Game,
  type Hooks,
} from '../../core/module.ts';
import type { ClearingId, ForestId, Seat } from '../../core/types.ts';
import { takeBattle } from '../../rules/actions.ts';
import { drawCards } from '../../rules/cards.ts';
import { factionOf } from '../../rules/hooks.ts';
import { addHits, ignoreHits, rolledAgainst } from '../../rules/inBattle.ts';
import { forestsAt, whatForbidsLeaving } from '../../rules/queries.ts';
import { placeAcclaim } from './acclaim.ts';
import { CAPTAINS } from './board.ts';
import { captainMoves, takeCaptainMove } from './moves.ts';
import { actingAt, type Fight, isActing, ownOf, prisonersIn, say } from './state.ts';

/** With the Acting Captain, where they are. */
export function fight(c: Ctx, seat: Seat, how: Fight, o: Parameters<typeof takeBattle>[2]) {
  say(c, seat, { type: 'fightBegun', fight: how });
  takeBattle(c, seat, o);
  if (how !== 'assault' || !isActing(c, seat, 'gladiator')) return;
  c.emit({ type: 'named', seat, name: 'Gladiator' }); // 23.11.2
  drawCards(c, seat);
}

const inAssault = (g: Game, seat: Seat, b: Battle) =>
  b.attacker === seat && ownOf(g, seat).fight === 'assault';
const inNab = (g: Game, seat: Seat, b: Battle) => b.attacker === seat && ownOf(g, seat).fight === 'nab';

/** Law 18.5.1.4.4: the Acting Captain gets away. */
function getAway(g: Game, seat: Seat, b: Battle, lost: RemovedGroup[]): Diversion | null {
  const { acting } = ownOf(g, seat);
  if (!inNab(g, seat, b) || !acting || !lost.some((p) => p.seat === seat && p.name === acting)) return null;
  if (whatForbidsLeaving(g, seat, b.at)) return null;
  return {
    lawRef: '18.5.1.4.4',
    prompt: `Your ${CAPTAINS[acting].name} was hit. Choose the forest they move to.`,
    label: `Move the ${CAPTAINS[acting].name}`,
    ways: forestsAt(g, b.at).map((to) => ({ seat, name: acting, to })),
  };
}

/** Law 18.2.6: the Acting Captain attacks, be it by a card such as Command Warren. Whoever was just hit still counts. */
const leads = (g: Game, seat: Seat, b: Battle, lost: RemovedGroup[] = []): boolean => {
  if (b.attacker !== seat) return false;
  const { acting, fight } = ownOf(g, seat);
  const place = actingAt(g, seat);
  return (
    fight !== null ||
    (place !== null && clearingAt(place) === b.at) ||
    lost.some((p) => p.seat === seat && p.name === acting)
  );
};

/** Law 18.2.6: one warrior, and all of them in an Assault (18.5.1.4.2), each to a forest without any prisoners. */
function capture(g: Game, seat: Seat, b: Battle, lost: RemovedGroup[]): Diversion | null {
  if (!leads(g, seat, b, lost)) return null;
  const taken = (b.fled ?? []).filter((x) => x.by === seat && x.seat !== seat);
  if (taken.length > 0 && !inAssault(g, seat, b)) return null;
  const isFree = (forest: ForestId) =>
    prisonersIn(g, seat, forest).length === 0 && !taken.some((x) => x.to === forest);
  const forests = forestsAt(g, b.at).filter(isFree);
  const ways = lost
    .filter((p) => p.by === seat && p.kind === 'warrior' && mayBeTaken(g, p, b.at))
    .flatMap((p) => forests.map((to): Fled => ({ seat: p.seat, name: p.name, to })));
  return {
    lawRef: inAssault(g, seat, b) ? '18.5.1.4.2' : '18.2.6',
    prompt: 'You take a warrior that you hit as a prisoner. Choose the forest.',
    label: 'Take a prisoner',
    ways,
  };
}
/** Not a warlord, whom only their own faction moves (Law 14.2.2, and the note on the Hundreds). */
const mayBeTaken = (g: Game, { seat, name }: RemovedGroup, at: ClearingId): boolean => {
  const { champions } = factionOf(g, seat);
  return !(champions?.staysPut && champions.names.includes(name)) && !whatForbidsLeaving(g, seat, at);
};

/** What fighting on the Knaves' side changes. */
export const battleHooks: Hooks = {
  divertsHits: (g, { seat }, b, lost) => getAway(g, seat, b, lost) ?? capture(g, seat, b, lost),
  ignoresFirstHit: (g, { seat }, b) =>
    b.attacker === seat && ownOf(g, seat).fight === 'skirmish' ? 'Skirmish' : undefined,
  battleAction: {
    when: 'afterRoll',
    side: 'attacker',
    options(g, { seat }, b) {
      if (inAssault(g, seat, b) && isActing(g, seat, 'arbiter'))
        return [{ id: 'arbiter', action: 'arbiter', label: 'Arbiter: deal a hit more, and take one more' }];
      if (inNab(g, seat, b) && isActing(g, seat, 'jailor') && rolledAgainst(b, seat) > 0)
        return [{ id: 'jailor', action: 'jailor', label: 'Jailor: ignore a rolled hit, and deal one less' }];
      return [];
    },
    use(_c, { seat }, b, o) {
      if (o.id === 'arbiter') {
        addHits(b, seat, 1, 'Arbiter'); // 23.5.2
        return addHits(b, b.defender, 1, 'Arbiter');
      }
      ignoreHits(b, seat, 1, 'Jailor'); // 23.12.2
      ignoreHits(b, b.defender, 1, 'Jailor');
    },
  },
  onBattleEnd: (g, { seat }, b) =>
    leads(g, seat, b)
      ? [{ because: seat, kind: 'knaves.after', step: 'acclaim', data: { at: b.at }, label: 'Have at Thee' }]
      : [],
};

/** Law 18.2.6 at the end of the battle, and the move after a Nab (18.5.1.4.4). */
export const after: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const place = actingAt(c, seat);
    // Whoever was hit in a Nab is in a forest now.
    const isThere = place !== null && clearingAt(place) === (f.data as { at: ClearingId }).at;
    if (f.step === 'acclaim') {
      c.goto('move', f.data);
      if (isThere) placeAcclaim(c, seat, place);
      return;
    }
    const isNab = ownOf(c, seat).fight === 'nab';
    const moves = f.step === 'move' && isNab && isThere ? captainMoves(c, seat) : [];
    if (moves.length === 0) {
      say(c, seat, { type: 'fightOver' });
      return c.pop();
    }
    c.ask({
      seat,
      kind: 'knaves.away',
      lawRef: '18.5.1.4.4',
      prompt: 'Your Captain was not hit. Move away after the Nab?',
      options: [...moves, { id: 'stay', action: 'stay', label: 'Stay there' }],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o, param) {
    c.goto('over', f.data);
    if (o.action === 'move') takeCaptainMove(c, seat, o, param);
  },
};
