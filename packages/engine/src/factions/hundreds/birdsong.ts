import type { Option } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Seat } from '../../core/types.ts';
import { inClearing, payPieces, placePieces } from '../../rules/pieces.ts';
import { canPlace, clearingsOf, inSupply, placesOf, warriorsAt } from '../../rules/queries.ts';
import { musterIn } from '../muster.ts';
import { MOOD_IDS, MOODS, type Mood, STRONGHOLD, WARLORD } from './board.ts';
import { giveUp, giveUpOptions } from './hoard.ts';
import { plunder, raze, rollMobDie } from './mobs.ts';
import { hasMood, hoardOf, ownOf, say, strengthOf, warlordAt } from './state.ts';

/** Law 14.4. Each step has a name of its own, since most of them can set something off. */
export const birdsong: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    switch (f.step) {
      case 'start':
        c.goto('plunder');
        return raze(c, seat);
      case 'plunder':
        c.goto('spread');
        return plunder(c, seat);
      case 'spread':
        c.goto('recruit');
        return rollMobDie(c, seat, '14.4.1');
      case 'recruit':
        c.goto('anoint');
        return recruit(c, seat);
      case 'anoint':
        return anoint(c, seat);
      case 'mood':
        return askMood(c, seat);
      case 'lavish':
        return askLavish(c, seat);
      default:
        throw new Error(`unknown step ${f.step}`);
    }
  },
  answer(c, f, { seat }, o) {
    switch (o.action) {
      case 'anoint':
        if (o.to?.at !== 'clearing') throw new Error(`${o.id} is no clearing`);
        c.goto('mood');
        return crown(c, seat, o.to.clearing);
      case 'mood':
        c.goto('lavish');
        return say(c, seat, { type: 'moodChosen', mood: o.id as Mood });
      case 'removeItem': {
        const at = warlordAt(c, seat);
        if (o.subject?.type !== 'item') throw new Error(`${o.id} is no item`);
        c.emit({ type: 'named', seat, name: MOODS.lavish.name });
        giveUp(c, seat, o.subject);
        if (at !== null) placePieces(c, seat, 'warrior', at, LAVISH);
        return;
      }
      case 'end':
        return c.pop();
      default:
        throw new Error(`${o.id} is no answer in ${f.step}`);
    }
  },
};

/** Law 14.4.2. */
function recruit(c: Ctx, seat: Seat) {
  const at = warlordAt(c, seat);
  if (at !== null) placePieces(c, seat, 'warrior', at, strengthOf(c, seat, 'prowess'));
  const places: Record<ClearingId, number> = {};
  for (const x of placesOf(c, seat, STRONGHOLD)) places[x] = (places[x] ?? 0) + 1;
  musterIn(c, 'hundreds.muster', { seat, places, lawRef: '14.4.2' });
}

/** Law 14.4.3: a warrior turns into the warlord. Only without any does the warlord come from nowhere. */
function anointable(g: Game, seat: Seat): ClearingId[] {
  const places = clearingsOf(g).filter((at) => canPlace(g, seat, WARLORD, at));
  const withWarriors = places.filter((at) => warriorsAt(g, at, seat) > 0);
  return withWarriors.length > 0 ? withWarriors : places;
}
function anoint(c: Ctx, seat: Seat) {
  const places = warlordAt(c, seat) === null ? anointable(c, seat) : [];
  const [only] = places;
  if (!only || places.length === 1) {
    c.goto('mood');
    if (only) crown(c, seat, only);
    return;
  }
  const isReplacing = warriorsAt(c, only, seat) > 0;
  c.ask({
    seat,
    kind: 'hundreds.anoint',
    lawRef: '14.4.3',
    prompt: isReplacing
      ? 'Anoint a new warlord. Choose the clearing where one replaces a warrior.'
      : 'Anoint a new warlord. You have no warriors on the map, so choose any clearing.',
    options: places.map((at) => ({
      id: `anoint:${at}`,
      action: 'anoint',
      label: 'Anoint',
      subject: { type: 'piece', seat, kind: 'warrior', name: WARLORD },
      from: { at: 'supply', seat },
      to: inClearing(at),
    })),
    unavailable: [],
  });
}
function crown(c: Ctx, seat: Seat, at: ClearingId) {
  c.emit({ type: 'named', seat, name: 'Anoint' });
  if (warriorsAt(c, at, seat) > 0) payPieces(c, [{ seat, kind: 'warrior', name: 'warrior', count: 1, at }]);
  placePieces(c, seat, WARLORD, at);
}

/** Law 14.4.4. Only the Lavish mood shows no item, so it is there unless it was the last one. */
export function openMoods(g: Game, seat: Seat): Mood[] {
  const { mood } = ownOf(g, seat);
  const items = [...hoardOf(g, seat, 'command'), ...hoardOf(g, seat, 'prowess')].map((x) => x.item);
  return MOOD_IDS.filter((id) => {
    const { item } = MOODS[id];
    return id !== mood && (item === null || !items.includes(item));
  });
}
function askMood(c: Ctx, seat: Seat) {
  const open = openMoods(c, seat);
  if (open.length === 0) return c.goto('lavish');
  c.ask({
    seat,
    kind: 'hundreds.mood',
    lawRef: '14.4.4',
    prompt: 'Choose the mood of your warlord for this turn.',
    options: open.map((id): Option => ({ id, action: 'mood', label: MOODS[id].name })),
    unavailable: [],
  });
}

/** Warriors for each item (Law 14.7.4). */
const LAVISH = 2;
function askLavish(c: Ctx, seat: Seat) {
  const items = [...hoardOf(c, seat, 'command'), ...hoardOf(c, seat, 'prowess')];
  const at = warlordAt(c, seat);
  if (!hasMood(c, seat, 'lavish') || items.length === 0 || at === null || !canPlace(c, seat, 'warrior', at))
    return c.pop();
  c.ask({
    seat,
    kind: 'hundreds.lavish',
    lawRef: '14.7.4',
    // Any number, even with nobody left to come: a mood opens again without its item (14.4.4).
    prompt:
      inSupply(c, seat, 'warrior') > 0
        ? 'Lavish: remove items from your Hoard for good? Each brings two warriors to your warlord.'
        : 'Lavish: remove items from your Hoard for good? You have no warriors left that could come for them.',
    options: [...giveUpOptions(items, seat), { id: 'end', action: 'end', label: 'Keep the rest' }],
    unavailable: [],
  });
}
