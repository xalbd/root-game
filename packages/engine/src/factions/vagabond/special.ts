import type { Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { cardOptions, subjectCard, takeRandomCard } from '../../rules/cards.ts';
import { handOf, isPresent, matchesClearing } from '../../rules/queries.ts';
import { endPhase } from '../../rules/turn.ts';
import type { TurnAction } from './action.ts';
import type { SpecialAction } from './board.ts';
import { damagedItems, pickedItems, pickItems } from './items.ts';
import { hereOf, othersOf } from './state.ts';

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
  othersOf(g, seat).filter((x) => isPresent(g, hereOf(g, seat), x) && handOf(g, x).length > 0);

/** "Take a card from the discard pile matching your clearing." */
const dayLabor: TurnAction = {
  law: '9.5.9',
  pays: 'torch',
  options: (g, seat) =>
    cardOptions(
      g.s.discard.filter((card) => matchesClearing(g, card, hereOf(g, seat))),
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

/** Law 9.5.9. What they do and take is on the character cards. */
export const SPECIAL: Record<SpecialAction, TurnAction> = { steal, dayLabor, hideout };
