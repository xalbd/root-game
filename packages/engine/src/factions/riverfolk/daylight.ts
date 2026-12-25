import type { Option, Refused } from '../../core/decisions.ts';
import type { Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { ClearingId, Json, Seat, Suit } from '../../core/types.ts';
import { battleOptions, moveOptions, takeBattle, takeMove } from '../../rules/actions.ts';
import { discard, drawCards } from '../../rules/cards.ts';
import { craftCard, craftOptions, payToCraft } from '../../rules/craft.ts';
import { sharedActions, takeShared } from '../../rules/phaseActions.ts';
import { inClearing, placePieces } from '../../rules/pieces.ts';
import {
  canPlace,
  clearingsOf,
  inSupply,
  placeName,
  riverside,
  rulerOf,
  suitsOf,
  warriorsAt,
} from '../../rules/queries.ts';
import { because, cannotPlace, refusedMoves, refusedPlaces } from '../../rules/refusals.ts';
import { score } from '../../rules/score.ts';
import { type Choices, orElse, together, unavailable } from '../choices.ts';
import { hasPost, POST_POINTS, postName, SUITS } from './board.ts';
import {
  boxOf,
  COMMITTED,
  choiceOf,
  chosenPurse,
  FUNDS,
  fundsOf,
  keep,
  onlyWay,
  type Purse,
  payIn,
  TRACK,
} from './funds.ts';

const POST_COST = 2;
/** What was chosen, by its id, until it is clear whose warriors pay for it. */
type Paying = { option: string; param: Json };
function chosenOption(g: Game, seat: Seat, { option }: Paying): Option {
  const found = actions(g, seat).options.find((o) => o.id === option);
  if (!found) throw new Error(`${option} is not possible any more`);
  return found;
}

/** Law 11.5: in any order and number. */
export const daylight: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    if (f.step === 'pay') return askForFunds(c, seat, chosenOption(c, seat, f.data as Paying));
    const { options, unavailable: missing } = together([actions(c, seat), sharedActions(c, seat)]);
    const funds = fundsOf(c, seat);
    c.ask({
      seat,
      kind: 'turn.action',
      lawRef: '11.5',
      prompt:
        funds === 0
          ? 'You have no funds left.'
          : `Use your funds (${funds} left), or go on. Funds that you keep can score in your next Birdsong.`,
      options: [...options, { id: 'end', action: 'end', label: 'Go to Evening' }],
      unavailable: missing,
      refused: funds === 0 ? [] : [...refusedMoves(c, seat), ...refusedPosts(c, seat)],
    });
  },
  answer(c, f, { seat }, o, param) {
    if (f.step === 'pay') {
      const paying = f.data as Paying;
      c.goto('act', null);
      if (o.action === 'back') return;
      act(c, seat, chosenOption(c, seat, paying), paying.param ?? undefined, chosenPurse(param));
      return;
    }
    if (takeShared(c, seat, o, param)) return;
    if (o.action === 'end') return c.pop();
    const only = onlyWay(usable(c, seat, o), priceOf(o));
    if (only) return act(c, seat, o, param, only);
    c.goto('pay', { option: o.id, param: param ?? null } satisfies Paying);
  },
};

/** What the funds are for, as printed on the board. */
const DEEDS: Record<string, string> = {
  move: 'Move',
  battle: 'Battle',
  craft: 'Craft',
  export: 'Export',
  draw: 'Draw',
  recruit: 'Recruit',
  establish: 'Trade post',
};
function askForFunds(c: Ctx, seat: Seat, o: Option) {
  const count = priceOf(o);
  c.ask({
    seat,
    kind: 'riverfolk.pay',
    lawRef: '11.5',
    prompt: `${DEEDS[o.action] ?? 'Pay'}: whose ${count === 1 ? 'warrior' : 'warriors'} do you use? ${
      o.action === 'recruit' ? 'It goes back to its owner.' : 'You get them back in your next Birdsong.'
    }`,
    options: [
      {
        id: 'pay',
        action: 'pay',
        label: count === 1 ? 'Use this warrior' : 'Use these warriors',
        param: choiceOf(usable(c, seat, o), count),
      },
      { id: 'back', action: 'back', label: 'Do something else' },
    ],
    unavailable: [],
  });
}

const isCrafting = (o: Option) => o.action === 'craft' || o.action === 'export';
/** The option of `craftOptions` that this one stands for. */
const asCraft = (o: Option): Option => ({ ...o, id: o.id.replace(/^export:/, 'craft:') });

function priceOf(o: Option): number {
  if (o.action === 'establish') return POST_COST;
  return isCrafting(o) ? usedSpaces(o).length : 1;
}
/** Which funds will do. */
function usable(g: Game, seat: Seat, o: Option): Purse {
  const funds = boxOf(g, seat, FUNDS);
  const only =
    o.action === 'establish' && o.to?.at === 'clearing'
      ? rulerOf(g, o.to.clearing) // 11.5.6.2
      : o.action === 'recruit' && inSupply(g, seat, 'warrior') === 0
        ? seat // Only this one comes back in time to be placed.
        : null;
  return only === null ? funds : { [only]: funds[only] ?? 0 };
}

/** Pay first, then do it. */
function act(c: Ctx, seat: Seat, o: Option, param: Json | undefined, funds: Purse) {
  if (isCrafting(o)) return craftWith(c, seat, o, funds);
  const isSpent = o.action === 'recruit' || o.action === 'establish';
  if (isSpent || o.action === 'draw') c.emit({ type: 'named', seat, name: NAMES[o.action] ?? o.action });
  keep(c, seat, funds, FUNDS, isSpent ? null : COMMITTED);
  switch (o.action) {
    case 'move':
      return takeMove(c, seat, o, param);
    case 'battle':
      return takeBattle(c, seat, o);
    case 'draw':
      return drawCards(c, seat);
    case 'recruit':
      placePieces(c, seat, 'warrior', placeIn(o));
      return;
    case 'establish': {
      const at = placeIn(o);
      if (o.subject?.type !== 'piece') throw new Error(`${o.id} has no trade post`);
      placePieces(c, seat, o.subject.name, at);
      placePieces(c, seat, 'warrior', at);
      return score(c, [{ seat, points: POST_POINTS, reason: 'establishing a trade post' }]);
    }
    default:
      throw new Error(`unknown action ${o.id}`);
  }
}
const NAMES: Record<string, string> = { recruit: 'Recruit', establish: 'Trade post', draw: 'Draw' };
function placeIn(o: Option): ClearingId {
  if (o.to?.at !== 'clearing') throw new Error(`${o.id} has no clearing`);
  return o.to.clearing;
}

/** Law 11.5.3: the funds go to the spaces that are used, not to the Committed box. */
function craftWith(c: Ctx, seat: Seat, o: Option, funds: Purse) {
  const spaces = usedSpaces(o);
  const owners = Object.entries(funds).flatMap(([owner, n]) =>
    Array.from({ length: n }, () => Number(owner)),
  );
  const place = () =>
    spaces.forEach((suit, i) => {
      keep(c, seat, { [owners[i] as Seat]: 1 }, FUNDS, TRACK[suit]);
    });
  if (o.action === 'craft') {
    // What the card does runs after this function returns.
    craftCard(c, seat, o);
    return place();
  }
  const { card } = payToCraft(c, seat, asCraft(o));
  place();
  c.emit({ type: 'named', seat, name: 'Export' }); // 11.5.3.1
  discard(c, seat, card);
  payIn(c, seat, 1);
}
/** The suits of the spaces, from the ids of the crafters. */
const usedSpaces = (o: Option): Suit[] =>
  SUITS.flatMap((suit) => Array.from({ length: o.id.split(`${TRACK[suit]}:`).length - 1 }, () => suit));

function actions(g: Game, seat: Seat): Choices {
  const funds = fundsOf(g, seat);
  if (funds === 0) {
    const names = ['move', 'battle', 'craft', 'export', 'draw', 'recruit', 'establish'];
    return together(names.map((action) => unavailable(action, 'You have no funds.', '11.5')));
  }
  const present = clearingsOf(g).some((at) => warriorsAt(g, at, seat) > 0);
  const nobody = 'You have no warriors on the map.';
  return together([
    orElse(moveOptions(g, seat), () =>
      unavailable('move', present ? 'No clearing next to your warriors can be reached.' : nobody, '4.2.1'),
    ),
    orElse(battleOptions(g, seat), () =>
      unavailable(
        'battle',
        present ? 'None of your warriors share a clearing with an enemy.' : nobody,
        '4.3',
      ),
    ),
    crafting(g, seat),
    g.s.deck.length > 0
      ? { options: [{ id: 'draw', action: 'draw', label: 'Draw a card' }], unavailable: [] }
      : unavailable('draw', 'There are no cards left.', '2.1'),
    recruits(g, seat),
    posts(g, seat),
  ]);
}

/** Law 11.5.3 and 11.5.3.1. Whatever can be crafted can be exported. */
function crafting(g: Game, seat: Seat): Choices {
  const craft = craftOptions(g, seat);
  const canPayIn = inSupply(g, seat, 'warrior') > 0;
  const exports = craft.options.map((o) => ({
    ...o,
    id: o.id.replace(/^craft:/, 'export:'),
    action: 'export',
    label: o.label.replace(/^Craft/, 'Export'),
    to: { at: 'discard' as const },
  }));
  if (canPayIn || exports.length === 0) {
    const missing = craft.unavailable.map((u) => ({ ...u, action: 'export', lawRef: '11.5.3.1' }));
    return together([craft, { options: exports, unavailable: missing }]);
  }
  return together([craft, unavailable('export', 'You have no warriors left in your supply.', '11.5.3.1')]);
}

/** Law 11.5.5. */
function recruits(g: Game, seat: Seat): Choices {
  const no = (reason: string) => unavailable('recruit', reason, '11.5.5');
  // A warrior of their own that they spend is back in time.
  if (inSupply(g, seat, 'warrior') === 0 && !(boxOf(g, seat, FUNDS)[seat] ?? 0))
    return no('You have no warriors left in your supply.');
  const options = riverside(g)
    .filter((at) => canPlace(g, seat, 'warrior', at))
    .map(
      (at): Option => ({
        id: `recruit:${at}`,
        action: 'recruit',
        label: 'Recruit a warrior',
        subject: { type: 'warrior', seat },
        from: { at: 'supply', seat },
        to: inClearing(at),
      }),
    );
  return orElse(options, () => no('You cannot place warriors on the river.'));
}

/** Law 11.5.6. */
function posts(g: Game, seat: Seat): Choices {
  const options = clearingsOf(g).flatMap((at): Option[] => {
    const ruler = rulerOf(g, at);
    return SUITS.flatMap((suit): Option[] => {
      if (ruler === null || whyNoPost(g, seat, at, suit)) return [];
      return [
        {
          id: `establish:${at}:${suit}`,
          action: 'establish',
          label: 'Trade post',
          subject: { type: 'piece', seat, kind: 'token', name: postName(suit) },
          from: { at: 'supply', seat },
          to: inClearing(at),
          points: POST_POINTS,
          costs: [
            {
              subject: { type: 'warrior', seat: ruler },
              from: { at: 'box', seat, box: FUNDS },
              count: POST_COST,
            },
          ],
        },
      ];
    });
  });
  return orElse(options, () =>
    unavailable(
      'establish',
      'It costs 2 funds of whoever rules the clearing, which must have no trade post and match one you have left.',
      '11.5.6',
    ),
  );
}

function whyNoPost(g: Game, seat: Seat, at: ClearingId, suit: Suit) {
  if (!suitsOf(g, at).includes(suit)) return because(`This trade post is for ${suit} clearings.`, '11.5.6.3');
  if (hasPost(g, seat, at)) return because('It has a trade post already.', '11.5.6.1');
  const ruler = rulerOf(g, at);
  if (ruler === null) return because('Nobody rules it.', '11.5.6.1');
  if ((boxOf(g, seat, FUNDS)[ruler] ?? 0) < POST_COST)
    return because(`It costs 2 funds of whoever rules ${placeName(g, at)}. You have too few.`, '11.5.6.2');
  if (inSupply(g, seat, postName(suit)) === 0)
    return because(`You have no ${suit} trade post left.`, '11.5.6.3');
  return cannotPlace(g, seat, postName(suit), at);
}
const refusedPosts = (g: Game, seat: Seat): Refused[] =>
  SUITS.filter((suit) => inSupply(g, seat, postName(suit)) > 0).flatMap((suit) =>
    refusedPlaces(g, 'establish', postName(suit), (at) => whyNoPost(g, seat, at, suit)),
  );
