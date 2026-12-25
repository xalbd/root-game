import { findQuest, quests } from '../../content/quests.ts';
import type { Act, BotChoice, Progress, Script, Step } from '../../core/automaton.ts';
import type { FactionModule, FrameHandler, Game, HitTarget, Hooks } from '../../core/module.ts';
import type { ClearingId, Item, ItemPiece, QuestInfo, Seat } from '../../core/types.ts';
import { drawCards } from '../../rules/cards.ts';
import { isAutomaton, seatOf } from '../../rules/hooks.ts';
import { inClearing } from '../../rules/pieces.ts';
import {
  at as clearing,
  clearingsOf,
  craftedItems,
  enemyPlayersOf,
  isEnemy,
  isPresent,
  mapOf,
  suitsOf,
  warriorsAt,
} from '../../rules/queries.ts';
import { fillRuins, searchRuin } from '../../rules/ruins.ts';
import { score } from '../../rules/score.ts';
import { damagedItems, undamagedItems } from '../vagabond/items.ts';
import { DECK, DONE, drawQuest, OPEN, questsIn } from '../vagabond/quests.ts';
import { battleIn } from './acts.ts';
import { automaton } from './automaton.ts';
import { choiceOf, hasTrait, isHard, levelOf } from './options.ts';
import { boardSuit, orderOf } from './order.ts';
import { LAW } from './script.ts';
import { atRandom } from './setup.ts';
import { craftStep, discardStep, nightmareStep, revealStep } from './steps.ts';
import { byPriority, bySetup, countAt, enemiesAt, mostFirst, pointsOf } from './targets.ts';
import { CHARACTERS, specialOf, type VagabotEvent } from './vagabotCharacters.ts';
import { exhaustItems, hitItems, repairItems, trackItems, usableItems } from './vagabotItems.ts';
import { distances, errand, hereOf, nearest, slips } from './vagabotTravel.ts';

const ID = 'clockwork-vagabot';

type Own = {
  character: string | null;
  /** The turn in which he slipped into a forest and rests (7.4.3). */
  slippedIn?: number;
  /** What the Scoundrel has left on building slots (7.7.5). */
  covered: Record<ClearingId, ItemPiece>;
};
const ownOf = (g: Game, seat: Seat) => seatOf(g, seat).own as Own;

/* Daylight: the order card says what he does (7.5). The steps below come in an order that suits all of them. */

type Action = 'explore' | 'quest' | 'aid' | 'battle' | 'repair' | 'special';
const PLANS: Record<string, Action[]> = {
  bird: ['explore', 'quest', 'aid', 'battle'],
  fox: ['explore', 'battle', 'special'],
  rabbit: ['battle', 'repair', 'special'],
  mouse: ['quest', 'aid', 'battle', 'repair'],
};
const QUESTING: Record<string, Action[]> = {
  bird: ['explore', 'quest', 'battle'],
  fox: ['explore', 'special', 'battle'],
  rabbit: ['special', 'aid', 'battle'],
  mouse: ['quest', 'aid', 'battle'],
};
const isQuesting = (g: Game, seat: Seat) => hasTrait(g, seat, 'questing');
const isResting = (g: Game, seat: Seat) => ownOf(g, seat).slippedIn === g.s.turn.number;
export function planOf(g: Game, seat: Seat): Action[] {
  const card = orderOf(g, seat);
  if (card === null || isResting(g, seat)) return [];
  return (isQuesting(g, seat) ? QUESTING : PLANS)[boardSuit(card)] ?? [];
}
const isDue = (action: Action) => (g: Game, seat: Seat) => planOf(g, seat).includes(action);

/** 7.4.3 */
const slip: Step = {
  law: '7.4.3',
  name: 'Slip',
  acts(g, { seat, done }) {
    if (done.length > 0 || undamagedItems(g, seat).length > 2) return [];
    return slips(g, seat).map((act) => ({
      ...act,
      run(c) {
        const event = { type: 'slipped', turn: c.s.turn.number } satisfies VagabotEvent;
        c.emit({ type: 'faction', seat, event });
        act.run(c);
      },
    }));
  },
};

/** 7.5.1 */
const explore = errand({
  law: '7.5.1',
  name: 'Explore',
  isDue: isDue('explore'),
  goal: (g, seat) =>
    nearest(
      g,
      seat,
      byPriority(
        g,
        clearingsOf(g).filter((at) => clearing(g, at).ruin?.items.length),
      ),
    ),
  act(g, { seat }, at) {
    if (usableItems(g, seat).length === 0 || !clearing(g, at).ruin) return null;
    return {
      id: `explore:${at}`,
      action: 'explore',
      label: 'Explore the ruin',
      to: inClearing(at),
      run(c) {
        exhaustItems(c, seat);
        searchRuin(c, { seat, at, name: 'Explore', lawRef: `${LAW} 7.5.1` });
      },
    };
  },
});

const questOf = (g: Game, seat: Seat): QuestInfo | undefined => findQuest(questsIn(g, seat, OPEN)[0] ?? '');
const quest = {
  law: '7.5.2',
  name: 'Quest',
  goal(g: Game, seat: Seat) {
    const open = questOf(g, seat);
    const places = clearingsOf(g).filter((at) => open && suitsOf(g, at).includes(open.suit));
    return nearest(g, seat, byPriority(g, places));
  },
  act(g: Game, { seat }: Progress, _at: ClearingId, times: number): Act | null {
    const open = questOf(g, seat);
    if (!open || usableItems(g, seat).length < 2) return null;
    const points = isQuesting(g, seat) ? 2 : 1;
    return {
      id: `quest:${times}`,
      action: 'quest',
      label: `Complete ${open.name}`,
      subject: { type: 'card', card: open.id },
      points,
      run(c) {
        exhaustItems(c, seat, 2);
        const pile = (name: string) => ({ zone: 'pile', seat, pile: name }) as const;
        c.emit({ type: 'cardMoved', card: open.id, from: pile(OPEN), to: pile(DONE) });
        score(c, [{ seat, points, reason: 'completing a quest' }]);
        if (questsIn(c, seat, DECK).length === 0) {
          // Our ruling: then the discarded ones are shuffled.
          const cards = c.shuffle([...questsIn(c, seat, DONE)]);
          for (const card of cards) c.emit({ type: 'cardMoved', card, from: pile(DONE), to: pile(DECK) });
        }
        drawQuest(c, seat);
      },
    };
  },
};
/** Adventurer: "spend any remaining items on repeated Quest actions." */
const moreQuests = errand({
  ...quest,
  isDue: (g, seat) => hasTrait(g, seat, 'adventurer') && planOf(g, seat).length > 0,
  most: () => Infinity,
  movesOn: true,
});

const itemsAt = (g: Game, seat: Seat, at: ClearingId) =>
  mostFirst(
    bySetup(g, [...g.s.seats.keys()]).filter(
      (x) => x !== seat && isPresent(g, at, x) && craftedItems(g, x).length > 0,
    ),
    (x) => -pointsOf(g, x),
  );
/**
 * 7.5.3. Our rulings: with Helper each item scores one more point and brings two cards. With Questing he takes one
 * item, since he aids "only once".
 */
const aid = errand({
  law: '7.5.3',
  name: 'Aid',
  isDue: isDue('aid'),
  goal: (g, seat) =>
    isQuesting(g, seat)
      ? nearest(
          g,
          seat,
          byPriority(g, clearingsOf(g)).filter((at) => itemsAt(g, seat, at).length > 0),
        )
      : hereOf(g, seat),
  act(g, { seat }, at) {
    const [target] = itemsAt(g, seat, at);
    if (target === undefined) return null;
    const crafted = craftedItems(g, target);
    const most = isQuesting(g, seat) ? 1 : crafted.length;
    const count = Math.min(usableItems(g, seat).length, most);
    if (count === 0) return null;
    const each = hasTrait(g, seat, 'helper') ? 2 : 1;
    return {
      id: `aid:${target}`,
      action: 'aid',
      label: `Exhaust ${count === 1 ? 'an item' : `${count} items`} to aid`,
      target,
      points: count * each,
      run(c) {
        exhaustItems(c, seat, count);
        c.emit({ type: 'named', seat, name: 'Aid' });
        for (const { id, item } of c.shuffle([...crafted]).slice(0, count))
          c.emit({
            type: 'itemMoved',
            item: { id, item },
            from: { zone: 'seat', seat: target },
            to: { zone: 'seat', seat },
          });
        score(c, [{ seat, points: count * each, reason: 'aiding' }]);
        if (isAutomaton(c, target)) score(c, [{ seat: target, points: 1, reason: 'being aided' }]);
        else drawCards(c, target, count * each);
      },
    };
  },
});

const isBerserk = (g: Game, seat: Seat) => hasTrait(g, seat, 'berserker');
const foesAt = (g: Game, seat: Seat, at: ClearingId): Seat[] => {
  const there = bySetup(g, enemyPlayersOf(g, seat)).filter((x) => isPresent(g, at, x));
  return isBerserk(g, seat)
    ? mostFirst(there, (x) => countAt(g, at, x))
    : mostFirst(there, (x) => pointsOf(g, x));
};
function battlefield(g: Game, seat: Seat): ClearingId | null {
  const far = distances(g, seat);
  const all = byPriority(g, clearingsOf(g)).filter((at) => far.has(at) && foesAt(g, seat, at).length > 0);
  if (isBerserk(g, seat))
    return (
      mostFirst(
        all,
        (at) => enemiesAt(g, at, seat),
        (at) => -(far.get(at) ?? 0),
      )[0] ?? null
    );
  const foes = mostFirst(bySetup(g, enemyPlayersOf(g, seat)), (x) => pointsOf(g, x));
  const foe = foes.find((x) => all.some((at) => isPresent(g, at, x)));
  if (foe === undefined) return null;
  const places = mostFirst(
    all.filter((at) => isPresent(g, at, foe)),
    (at) => countAt(g, at, foe, ['building', 'token']),
    (at) => -warriorsAt(g, at, foe),
  );
  return nearest(g, seat, places);
}
/** 7.5.4: once for one item, and again for two each as long as anything of theirs is left. */
const battle = errand({
  law: '7.5.4',
  name: 'Battle',
  isDue: isDue('battle'),
  most: (g, seat) => (hasTrait(g, seat, 'adventurer') ? 1 : Infinity),
  goal: battlefield,
  act(g, p, at, times) {
    const { seat, memo } = p;
    const cost = times === 0 ? 1 : 2;
    if (usableItems(g, seat).length < cost) return null;
    const act = battleIn(g, seat, at, (players) => {
      if (times > 0) return players.filter((x) => x === memo.foe);
      return foesAt(g, seat, at).filter((x) => players.includes(x));
    });
    if (!act) return null;
    return {
      ...act,
      run(c) {
        memo.foe = act.target ?? null;
        exhaustItems(c, seat, cost);
        act.run(c);
      },
    };
  },
});
/** 7.5.5 */
const repair: Step = {
  law: '7.5.5',
  name: 'Repair',
  acts(g, { seat, done }) {
    if (done.length > 0 || !isDue('repair')(g, seat)) return [];
    if (damagedItems(g, seat).length === 0 || usableItems(g, seat).length === 0) return [];
    return [
      {
        id: 'repair',
        action: 'repair',
        label: 'Repair an item',
        run(c) {
          exhaustItems(c, seat);
          repairItems(c, seat);
        },
      },
    ];
  },
};
/** 7.5.6. With Questing it comes earlier. */
const special = (withQuesting: boolean): Step => ({
  law: '7.5.6',
  name: 'Special',
  acts: (g, { seat, done }) =>
    done.length > 0 || isQuesting(g, seat) !== withQuesting || !isDue('special')(g, seat)
      ? []
      : specialOf(g, seat, ownOf(g, seat).character),
});

/** 7.6.1 */
const refresh: Step = {
  law: '7.6.1',
  name: 'Refresh',
  does(c, { seat }) {
    const change = levelOf(c, seat) === 'easy' ? -1 : isHard(c, seat) ? 1 : 0;
    const count = (damagedItems(c, seat).length > 0 ? 4 : 6) + change;
    const ids = undamagedItems(c, seat)
      .filter((x) => x.exhausted)
      .slice(0, count)
      .map((x) => x.id);
    if (ids.length > 0) c.emit({ type: 'itemsChanged', seat, ids, exhausted: false });
  },
};
/** 7.6.2 */
const rest: Step = {
  law: '7.6.2',
  name: 'Repair',
  does(c, { seat }) {
    const isInForest = hereOf(c, seat) === null;
    repairItems(c, seat, isInForest ? Infinity : isBerserk(c, seat) ? 2 : 1);
  },
};

const script: Script = {
  birdsong: [revealStep('7.4.1'), craftStep('7.4.2'), slip],
  daylight: [
    explore,
    special(true),
    errand({ ...quest, isDue: isDue('quest') }),
    aid,
    battle,
    repair,
    special(false),
    moreQuests,
  ],
  evening: [refresh, rest, nightmareStep, discardStep('7.6.3')],
};

/** Our ruling on which four of the items marked "S", since he treats all alike. The Tinker does without the last. */
const START: Item[] = ['torch', 'boot', 'sword', 'tea'];
/** 7.3 */
const setup: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    c.pop();
    const chosen = choiceOf(c, seat).character;
    const character =
      chosen && CHARACTERS[chosen] ? chosen : (atRandom(c, Object.keys(CHARACTERS)) as string);
    const event = { type: 'characterChosen', character } satisfies VagabotEvent;
    c.emit({ type: 'faction', seat, event });
    const { forests } = mapOf(c);
    const most = Math.max(...forests.map((x) => x.clearings.length));
    const forest = atRandom(
      c,
      forests.filter((x) => x.clearings.length === most),
    );
    if (!forest) throw new Error('the map has no forests');
    c.emit({ type: 'pawnPlaced', seat, at: { at: 'forest', forest: forest.id } });
    c.emit({ type: 'pileFilled', seat, pile: DECK, cards: c.shuffle(quests.map((q) => q.id)) });
    drawQuest(c, seat);
    fillRuins(c);
    for (const item of START.slice(0, CHARACTERS[character]?.items))
      c.emit({
        type: 'itemMoved',
        item: { id: `start-${item}`, item },
        from: { zone: 'box' },
        to: { zone: 'seat', seat },
      });
  },
};

const DAMAGED_BY_REMOVAL = 3;
const hooks: Hooks = {
  movesWithoutRule: () => true, // 7.2.2
  coversSlots: (g, { seat }, at) => (ownOf(g, seat).covered[at] ? 1 : 0),
  maxRolledHits: (g, { seat }) => 1 + Math.min(2, trackItems(g, seat).length), // 7.2.4
  extraHits: (g, { seat }, b) =>
    b.attacker === seat && trackItems(g, seat).length === 3
      ? { name: 'the third item on their Battle Track', count: 1 }
      : null,
  hitsBeforeRoll: (g, { seat }, b) =>
    b.attacker === seat && hasTrait(g, seat, 'marksman') ? { name: 'Marksman', count: 1 } : null,
  // Our ruling, like that for the Vagabond (9.2.4): without any item that could still be damaged.
  isDefenseless: (g, { seat }) => undamagedItems(g, seat).length === 0,
  // 7.2.5
  absorbs: (g, { seat }) =>
    hitItems(g, seat).map((list) => list.map(({ id, item }): HitTarget => ({ type: 'item', id, item }))),
  // 7.5.4
  removalPoints(g, { seat }, { cause, pieces }) {
    if (cause !== 'battle' || g.s.turn.seat !== seat) return null;
    const warriors = pieces.filter((p) => p.by === seat && p.kind === 'warrior' && isEnemy(g, seat, p.seat));
    return { points: warriors.reduce((n, p) => n + p.count, 0), reason: 'removing warriors' };
  },
  // 7.2.1.I
  onRemoved(g, { seat }, { wiped }) {
    const here = hereOf(g, seat);
    if (!wiped || here === null || !wiped.clearings.includes(here) || !isEnemy(g, seat, wiped.by)) return [];
    return [{ because: seat, kind: `${ID}.damage`, step: 'start', data: { seat }, label: 'Full Removal' }];
  },
  // 7.7.6
  forDefender: {
    label: 'Enlist the Arbiter',
    raises: (g, { seat }, b) =>
      ownOf(g, seat).character === 'arbiter' && hereOf(g, seat) === b.at ? trackItems(g, seat).length : null,
    enlist(c, { seat }) {
      c.emit({ type: 'named', seat, name: 'Protector' });
      score(c, [{ seat, points: 1, reason: 'protecting a defender' }]);
    },
  },
};
const damage: FrameHandler = {
  enter(c, f) {
    const { seat } = f.data as { seat: Seat };
    c.pop();
    const ids = hitItems(c, seat)
      .flat()
      .slice(0, DAMAGED_BY_REMOVAL)
      .map((x) => x.id);
    if (ids.length > 0) c.emit({ type: 'itemsChanged', seat, ids, damaged: true });
  },
};

export type VagabotSummary = BotChoice & {
  character: string;
  quest: string | null;
  /** The ids of the items on the Battle Track. */
  track: string[];
  /** The most hits that he can roll. */
  most: number;
  plan: Action[];
  covered: Record<ClearingId, ItemPiece>;
};

/** Law of Rootbotics 7: Vagabot. */
export const vagabot: FactionModule<Own, VagabotEvent> = automaton<Own, VagabotEvent>({
  id: ID,
  setupOrder: 'D',
  notWith: { 'vagabond-2': `${LAW} 3.2`, knaves: '18.2.1' },
  pieces: { pawn: { kind: 'pawn', count: 1 } },
  keepsItems: true,
  piles: { [DECK]: 'none', [OPEN]: 'all', [DONE]: 'all' },
  automaton: {
    standsFor: 'vagabond',
    script,
    levels: {
      easy: 'Refresh one less item during Evening.',
      challenging: 'Refresh one more item during Evening.',
      nightmare: 'Refresh one more item during Evening. At the end of the evening, score one victory point.',
    },
    traits: {
      adventurer: {
        name: 'Adventurer',
        text: 'Battle only once per turn. At the end of Daylight, spend any remaining items on repeated Quest actions.',
      },
      berserker: {
        name: 'Berserker',
        text: 'During the Battle action, target the clearing with the most pieces and target the player with the most pieces in that clearing. At the end of your turn, repair one additional item.',
      },
      helper: {
        name: 'Helper',
        text: 'When taking the Aid action, score an additional victory point. The aided player then takes two cards instead of one.',
      },
      marksman: {
        name: 'Marksman',
        text: 'When attacking, deal one immediate hit to your opponent (scoring a point if a warrior is removed) before the dice are rolled.',
      },
      questing: {
        name: 'Questing',
        text: 'Count damaged items toward the 6/9/12 items needed to place items on your Battle Track. Items cannot be removed from the Battle Track. Quests score an extra victory point. Whenever you Aid, move to the nearest clearing that has a player with any items in their Crafted Items box, but only aid them once. Use these updated Daylight actions: Fox: Explore, Special, Battle. Rabbit: Special, Aid, Battle. Mouse: Quest, Aid, Battle. Bird: Explore, Quest, Battle.',
      },
    },
    characters: Object.fromEntries(
      Object.entries(CHARACTERS).map(([id, { name, text }]) => [id, { name, text }]),
    ),
  },
  initial: () => ({ character: null, covered: {} }),
  setup: `${ID}.setup`,
  frames: { [`${ID}.setup`]: setup, [`${ID}.damage`]: damage },
  evolve(own, e) {
    switch (e.type) {
      case 'characterChosen':
        own.character = e.character;
        return;
      case 'slipped':
        own.slippedIn = e.turn;
        return;
      case 'slotCovered':
        own.covered[e.at] = e.item;
        return;
      default:
        e satisfies never;
        throw new Error('unknown event');
    }
  },
  summary: (g, seat): VagabotSummary => ({
    ...choiceOf(g, seat),
    character: ownOf(g, seat).character ?? '',
    quest: questsIn(g, seat, OPEN)[0] ?? null,
    track: trackItems(g, seat).map((x) => x.id),
    most: 1 + Math.min(2, trackItems(g, seat).length),
    plan: planOf(g, seat),
    covered: ownOf(g, seat).covered,
  }),
  hooks,
});
