import { type Option, playerIn } from '../../core/decisions.ts';
import type { FrameHandler, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { battleOptions, startBattle } from '../../rules/actions.ts';
import {
  cardOptions,
  consequence,
  drawCards,
  hasCardsToTake,
  subjectCard,
  takeRandomCard,
} from '../../rules/cards.ts';
import { inClearing, removeAllEnemies, removePieces } from '../../rules/pieces.ts';
import {
  enemiesOf,
  isOfClearing,
  isPresent,
  isScorched,
  mayChange,
  removableAt,
} from '../../rules/queries.ts';
import { changesForbidden } from '../../rules/refusals.ts';
import { endPhase } from '../../rules/turn.ts';
import type { TurnAction } from './action.ts';
import type { SpecialAction } from './board.ts';
import {
  damagedItems,
  exhaust,
  paidItems,
  pay,
  payAny,
  pickedItems,
  pickItems,
  readyItems,
} from './items.ts';
import { con, improvise } from './quests.ts';
import { hereOf, othersOf } from './state.ts';
import { glideOptions, takeSlip } from './travel.ts';

const HIDEOUT_REPAIRS = 3;

/** "Take a random card from a player in your clearing." */
const steal: TurnAction = {
  law: '9.5.9',
  pays: 'torch',
  options: (g, seat) =>
    victims(g, seat).map((target) => ({
      id: `steal:${target}`,
      action: 'steal',
      label: 'Steal a random card from',
      from: { at: 'hand', seat: target },
      to: { at: 'hand', seat },
      target,
    })),
  otherwise: () => 'No other player here has any cards.',
  take(c, seat, o) {
    if (o.target === undefined) throw new Error(`${o.id} is not about a player`);
    c.emit({ type: 'named', seat, name: 'Steal' });
    takeRandomCard(c, o.target, { zone: 'hand', seat });
  },
};
const victims = (g: Game, seat: Seat): Seat[] =>
  othersOf(g, seat).filter((x) => isPresent(g, hereOf(g, seat), x) && hasCardsToTake(g, x));

/** "Take a card from the discard pile matching your clearing." */
const dayLabor: TurnAction = {
  law: '9.5.9',
  pays: 'torch',
  options: (g, seat) =>
    cardOptions(
      g.s.discard.filter((card) => isOfClearing(g, card, hereOf(g, seat))),
      'dayLabor',
      'Take',
      { zone: 'discard' },
      { zone: 'hand', seat },
    ),
  otherwise: () => "No card in the discard pile matches your clearing's suit.",
  take(c, seat, o) {
    c.emit({ type: 'named', seat, name: 'Day Labor' });
    c.emit({
      type: 'cardMoved',
      card: subjectCard(o),
      from: { zone: 'discard' },
      to: { zone: 'hand', seat },
    });
  },
};

/** "Repair three items. Then, immediately end Daylight." With fewer, all of them (Law 1.5.4). */
const hideout: TurnAction = {
  law: '9.5.9',
  pays: 'torch',
  anywhere: true,
  options(g, seat) {
    const damaged = damagedItems(g, seat);
    if (damaged.length === 0) return [];
    return [
      {
        id: 'hideout',
        action: 'hideout',
        label: 'Repair three items, then end Daylight',
        ...pickItems(damaged, HIDEOUT_REPAIRS),
      },
    ];
  },
  otherwise: () => 'You have no damaged items.',
  take(c, seat, _o, param) {
    const ids = pickedItems(damagedItems(c, seat), HIDEOUT_REPAIRS, param);
    c.emit({ type: 'named', seat, name: 'Hideout' });
    c.emit({ type: 'itemsChanged', seat, ids, damaged: false });
    endPhase(c);
  },
};

/** Law 26.4.2: whom to make fight. Whom they fight is asked next, and only then is the torch exhausted. */
const instigate: TurnAction = {
  law: '26.4.2',
  pays: 'torch',
  paysLater: true,
  options: (g, seat) =>
    [...g.s.seats.keys()]
      .filter((x) => fightsHere(g, seat, x).length > 0)
      .map(
        (target): Option => ({
          id: `instigate:${target}`,
          action: 'instigate',
          label: 'Force to attack:',
          target,
          to: inClearing(hereOf(g, seat)),
        }),
      ),
  otherwise: () => 'Nobody here could attack anyone.',
  take(c, _seat, { target }) {
    if (target === undefined) throw new Error('nobody was named');
    c.push('vagabond.instigate', 'ask', { attacker: target } satisfies Instigated);
  },
};
type Instigated = { attacker: Seat };
const fightsHere = (g: Game, seat: Seat, attacker: Seat): Option[] => {
  const here = hereOf(g, seat);
  return battleOptions(g, attacker, (at) => at === here, seat);
};
export const instigated: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const { attacker } = f.data as Instigated;
    c.ask({
      seat,
      kind: 'vagabond.instigate',
      lawRef: '26.4.2',
      prompt: attacker === seat ? 'Whom do you attack?' : `Whom does ${playerIn(attacker)} have to attack?`,
      options: [
        ...fightsHere(c, seat, attacker).map(({ battle, ...o }) =>
          attacker === seat || !battle
            ? { ...o, ...(battle && { battle }) }
            : { ...o, action: 'instigate', label: 'Make them attack', battle: { ...battle, attacker } },
        ),
        { id: 'back', action: 'back', label: 'Do something else' },
      ],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o) {
    c.pop();
    if (o.action === 'back') return;
    if (o.target === undefined) throw new Error(`${o.id} is not a battle`);
    pay(c, seat, 'torch');
    c.emit({ type: 'named', seat, name: 'Instigate' });
    startBattle(c, (f.data as Instigated).attacker, o.target, hereOf(c, seat), seat);
  },
};

/** Law 26.6.2. The torch stays there for good. */
const scorch: TurnAction = {
  law: '26.6.2',
  pays: 'torch',
  paysLater: true,
  options(g, seat) {
    const here = hereOf(g, seat);
    if (isScorched(g, here) || !mayChange(g, seat, here)) return [];
    return [
      {
        id: 'scorch',
        action: 'scorch',
        label: 'Remove all enemy pieces here for good',
        to: inClearing(here),
        ...consequence(['Nothing can be placed or moved here any more, and you cannot come back.']),
      },
    ];
  },
  otherwise: (g, seat) =>
    isScorched(g, hereOf(g, seat))
      ? 'This clearing has burned down already.'
      : changesForbidden(g, seat, hereOf(g, seat)),
  take(c, seat) {
    const here = hereOf(c, seat);
    const [torch] = readyItems(c, seat, 'torch');
    if (!torch) throw new Error('no torch to leave here');
    c.emit({ type: 'named', seat, name: 'Scorched Earth' });
    c.emit({ type: 'clearingScorched', seat, at: here, item: torch.id });
    removeAllEnemies(c, seat, [here]);
  },
};

/** Law 26.8.2. */
const glide: TurnAction = {
  law: '26.8.2',
  pays: 'torch',
  anywhere: true,
  options: glideOptions,
  otherwise: () => 'You may not leave this clearing.',
  take: takeSlip,
};

/** Law 26.11.2. */
const duel: TurnAction = {
  law: '26.11.2',
  options(g, seat) {
    const here = hereOf(g, seat);
    const items = readyItems(g, seat);
    if (items.length === 0 || !mayChange(g, seat, here)) return [];
    return enemiesOf(g, seat).flatMap((target) =>
      removableAt(g, here, target)
        .filter((p) => p.kind === 'warrior')
        .map(
          ({ seat: owner, kind, name }): Option => ({
            id: `duel:${target}:${name}`,
            action: 'duel',
            label: 'Remove 1 warrior of',
            subject:
              name === 'warrior'
                ? { type: 'warrior', seat: owner }
                : { type: 'piece', seat: owner, kind, name },
            from: inClearing(here),
            to: { at: 'supply', seat: owner },
            target,
            ...payAny(seat, items, 1),
          }),
        ),
    );
  },
  otherwise(g, seat) {
    if (readyItems(g, seat).length === 0) return 'You have no face-up, undamaged item to exhaust.';
    const here = hereOf(g, seat);
    return mayChange(g, seat, here)
      ? 'No enemy has a warrior here that can be removed.'
      : changesForbidden(g, seat, here);
  },
  take(c, seat, o, param) {
    const here = hereOf(c, seat);
    const loser = removableAt(c, here, o.target ?? -1).find((p) => o.id === `duel:${p.seat}:${p.name}`);
    if (!loser) throw new Error(`${o.id} hits nobody`);
    const ids = paidItems(readyItems(c, seat), 1, param);
    c.emit({ type: 'named', seat, name: 'Duel' });
    removePieces(c, 'effect', [{ ...loser, count: 1, at: here, by: seat, forgiven: true }]);
    exhaust(c, seat, ids);
    c.emit({ type: 'itemsChanged', seat, ids, damaged: true });
    drawCards(c, seat, 1);
  },
};

/** Law 26. What they do and take is on the character cards. */
export const SPECIAL: Record<Exclude<SpecialAction, 'coerce'>, TurnAction> = {
  steal,
  dayLabor,
  hideout,
  instigate,
  scorch,
  improvise,
  glide,
  con,
  duel,
};
