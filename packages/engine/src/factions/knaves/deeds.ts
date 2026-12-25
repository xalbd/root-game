import type { Option, Place, Unavailable } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { HeldItem, Json, Location, Seat } from '../../core/types.ts';
import { battleOptions } from '../../rules/actions.ts';
import { drawCards } from '../../rules/cards.ts';
import { craftCard, craftOptions, readyCrafters } from '../../rules/craft.ts';
import { enemiesOf, handOf, inSupply, isPresent, suitsOf } from '../../rules/queries.ts';
import { type Choices, orElse, unavailable } from '../choices.ts';
import { canAcclaim, placeAcclaim } from './acclaim.ts';
import { fight } from './battle.ts';
import { ACCLAIM, CAPTAINS, DEEDS, type Deed, isDeed } from './board.ts';
import { captainMoves, takeCaptainMove } from './moves.ts';
import { actingAt, type Fight, hasAcclaim, isActing, placeSkunks, say } from './state.ts';

/*
 * Law 18.5.1.4: what a flipped item does. Moves and battles are options for the map, so an item and a place are all
 * that a player has to choose.
 */

const DASH_MOVES = 2;
const HARRIER_MOVES = 3;

const costs = (seat: Seat, items: HeldItem[]): Pick<Option, 'costs'> => ({
  costs: items.map(({ id, item }) => ({
    subject: { type: 'item', id, item },
    from: { at: 'items', seat },
    count: 1,
  })),
});
const as = (deed: Deed, o: Option): Option => ({
  ...o,
  id: `${deed}:${o.id}`,
  action: deed,
  label: DEEDS[deed].name,
});
const enemyAt = (g: Game, seat: Seat, place: Place | undefined): boolean =>
  place?.at === 'clearing' && enemiesOf(g, seat).some((x) => isPresent(g, place.clearing, x));

/** Battles where the Acting Captain is. */
export function captainBattles(g: Game, seat: Seat): Option[] {
  const place = actingAt(g, seat);
  return place?.at === 'clearing' ? battleOptions(g, seat, (at) => at === place.clearing) : [];
}

/** What a deed can do now, without its price, or why it can do nothing. */
function waysTo(g: Game, seat: Seat, deed: Deed): Choices {
  const no = (reason: string) => unavailable(deed, reason, DEEDS[deed].lawRef);
  const place = actingAt(g, seat);
  if (!place) return no('Your Captain is not on the map.');
  const battles = () => captainBattles(g, seat).map((o) => as(deed, o));
  /** A move first, to where there is somebody to fight. */
  const charges = (isOpen: boolean, label: string = DEEDS[deed].name) =>
    isOpen
      ? captainMoves(g, seat)
          .filter((o) => enemyAt(g, seat, o.to))
          .map((o) => ({ ...as(deed, o), label }))
      : [];
  switch (deed) {
    case 'dash':
      return orElse(
        captainMoves(g, seat, true).map((o) => as(deed, o)),
        () => no('Your Captain cannot move.'),
      );
    case 'assault':
      return orElse([...battles(), ...charges(isActing(g, seat, 'ronin'), 'Move, then assault')], () =>
        no('There is no enemy with your Captain.'),
      );
    case 'skirmish': {
      const isInWoods = place.at === 'forest';
      if (!isInWoods && !isActing(g, seat, 'scoundrel'))
        return no('A Skirmish begins in a forest, and your Captain is in a clearing.');
      return orElse(charges(true), () => no('There is no enemy in a clearing next to your Captain.'));
    }
    case 'nab':
      return orElse(battles(), () => no('There is no enemy with your Captain.'));
    case 'revel': {
      const skunks = inSupply(g, seat, 'warrior');
      if (skunks === 0 && !canAcclaim(g, seat, place)) return no('You have nothing left to place there.');
      return { options: [here(deed, seat, place)], unavailable: [] };
    }
    case 'gift':
      return { options: [here(deed, seat, place)], unavailable: [] };
    case 'serve': {
      if (place.at === 'forest') return no('Your Captain is in a forest.');
      if (canAcclaim(g, seat, place)) return { options: [here(deed, seat, place)], unavailable: [] };
      if (!hasAcclaim(g, seat, place)) return no('You can place no acclaim there.');
      if (servers(g, seat, place).length === 0) return no('All matching acclaim has crafted this turn.');
      const { unavailable: missing } = craftOptions(g, seat, servers(g, seat, place));
      const [why] = missing;
      return {
        options: [{ ...here(deed, seat, place), ...(why && { obstacle: why.reason }) }],
        unavailable: [],
      };
    }
  }
}
const here = (deed: Deed, seat: Seat, place: Location): Option => ({
  id: deed,
  action: deed,
  label: DEEDS[deed].name,
  subject:
    deed === 'gift' || deed === 'serve'
      ? { type: 'piece', seat, kind: 'token', name: ACCLAIM }
      : { type: 'warrior', seat },
  to: place,
});

/** Every way to do these with an item of its own, or with the ones that a Captain chose instead. */
export function deedOptions(
  g: Game,
  seat: Seat,
  deeds: readonly Deed[],
  payment: (deed: Deed) => HeldItem[] | null,
): Choices {
  const options: Option[] = [];
  const missing: Unavailable[] = [];
  for (const deed of deeds) {
    const items = payment(deed);
    if (!items) {
      const { item, lawRef } = DEEDS[deed];
      missing.push({ action: deed, reason: `You have no ${item} face up.`, lawRef });
      continue;
    }
    const ways = waysTo(g, seat, deed);
    options.push(...ways.options.map((o) => ({ ...o, ...costs(seat, items) })));
    missing.push(...ways.unavailable);
  }
  return { options, unavailable: missing };
}

/** Flip the items and do it. */
export function takeDeed(c: Ctx, seat: Seat, o: Option, param: Json | undefined) {
  const deed = o.action;
  const place = actingAt(c, seat);
  if (!isDeed(deed) || !place) throw new Error(`${o.id} is no deed`);
  const ids = (o.costs ?? []).flatMap((x) => (x.subject.type === 'item' ? [x.subject.id] : []));
  c.emit({ type: 'itemsChanged', seat, ids, exhausted: true });
  c.emit({ type: 'named', seat, name: DEEDS[deed].name });
  switch (deed) {
    case 'dash': {
      const left = (isActing(c, seat, 'harrier') ? HARRIER_MOVES : DASH_MOVES) - 1;
      c.push('knaves.dash', 'ask', { left });
      return takeCaptainMove(c, seat, o, param);
    }
    case 'assault':
    case 'skirmish':
    case 'nab': {
      if (o.target !== undefined) return fight(c, seat, deed, o);
      const how: Fight = deed === 'skirmish' && place.at === 'clearing' ? 'raid' : deed; // 23.6.2
      say(c, seat, { type: 'fightBegun', fight: how });
      c.push('knaves.charge', 'ask', { how, lawRef: DEEDS[deed].lawRef });
      return takeCaptainMove(c, seat, o, param);
    }
    case 'revel': {
      const isAcclaimed = hasAcclaim(c, seat, place);
      placeSkunks(c, seat, place, isAcclaimed ? 2 : 1);
      return placeAcclaim(c, seat, place);
    }
    case 'gift': {
      drawCards(c, seat, hasAcclaim(c, seat, place) ? 2 : 1);
      return placeAcclaim(c, seat, place);
    }
    case 'serve': {
      if (isActing(c, seat, 'tinker')) c.push('knaves.tinker', 'draw');
      if (!hasAcclaim(c, seat, place)) return placeAcclaim(c, seat, place);
      return c.push('knaves.serve', 'ask');
    }
  }
}

/** The rest of a Dash. */
export const dash: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const { left } = f.data as { left: number };
    const moves = left > 0 ? captainMoves(c, seat, true).map((o) => as('dash', o)) : [];
    if (moves.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'knaves.dash',
      lawRef: DEEDS.dash.lawRef,
      prompt: `Dash on? ${left === 1 ? 'One more move' : `Up to ${left} more moves`}, whoever rules.`,
      options: [...moves, { id: 'stop', action: 'stop', label: 'Dash no further' }],
      unavailable: [],
    });
  },
  answer(c, f, { seat }, o, param) {
    if (o.action === 'stop') return c.pop();
    c.goto('ask', { left: (f.data as { left: number }).left - 1 });
    takeCaptainMove(c, seat, o, param);
  },
};

/** The battle after a move, wherever there is a choice of enemies. */
export const charge: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const { how, lawRef } = f.data as { how: Fight; lawRef: string };
    const options = captainBattles(c, seat);
    const [only] = options;
    if (!only) {
      c.pop();
      return say(c, seat, { type: 'fightOver' });
    }
    if (options.length === 1) {
      c.pop();
      return fight(c, seat, how, only);
    }
    c.ask({ seat, kind: 'knaves.charge', lawRef, prompt: 'Choose whom to fight.', options, unavailable: [] });
  },
  answer(c, f, { seat }, o) {
    c.pop();
    fight(c, seat, (f.data as { how: Fight }).how, o);
  },
};

/** Acclaim that a Serve can activate: in clearings that match the Acting Captain's. */
function servers(g: Game, seat: Seat, place: Location) {
  if (place.at !== 'clearing') return [];
  const suits = suitsOf(g, place.clearing);
  return readyCrafters(g, seat).filter((x) => x.suits.some((suit) => suits.includes(suit)));
}
/** Law 18.5.1.4.7: any number of cards. */
export const serve: FrameHandler = {
  enter(c) {
    const { seat } = c.s.turn;
    const place = actingAt(c, seat);
    const crafters = place ? servers(c, seat, place) : [];
    if (crafters.length === 0 || handOf(c, seat).length === 0) return c.pop();
    const { options, unavailable } = craftOptions(c, seat, crafters);
    c.ask({
      seat,
      kind: 'knaves.serve',
      lawRef: DEEDS.serve.lawRef,
      prompt: `Craft with ${crafters.length === 1 ? 'the acclaim' : `any of the ${crafters.length} acclaim`} that matches your Captain's clearing.`,
      options: [...options, { id: 'done', action: 'done', label: 'Craft no more' }],
      unavailable,
    });
  },
  answer(c, _f, { seat }, o) {
    const place = actingAt(c, seat);
    if (o.action === 'done' || !place) return c.pop();
    craftCard(c, seat, o, servers(c, seat, place));
  },
};
/** Law 23.2.2. */
export const tinker: FrameHandler = {
  enter(c) {
    const { seat } = c.s.turn;
    c.pop();
    c.emit({ type: 'named', seat, name: CAPTAINS.tinker.name });
    drawCards(c, seat);
  },
};
