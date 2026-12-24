import type { Option } from '../../core/decisions.ts';
import type { Crafter, Ctx, FrameHandler, Game } from '../../core/module.ts';
import type { Seat } from '../../core/types.ts';
import { craftCard, craftOptions } from '../../rules/craft.ts';
import { craftedItems, enemyPlayersOf, isPresent, mayChange, suitsOf } from '../../rules/queries.ts';
import { type Choices, orElse, unavailable } from '../choices.ts';
import { captainMoves, takeCaptainMove } from './moves.ts';
import { actingAt, isActing, say } from './state.ts';

const LAW = '18.5.1.3';

/** Law 18.2.8: the Acting Captain, who counts as the suit of their clearing. */
function captainCrafts(g: Game, seat: Seat): Crafter[] {
  const place = actingAt(g, seat);
  if (place?.at !== 'clearing' || !mayChange(g, seat, place.clearing)) return [];
  return [{ id: 'captain', suits: suitsOf(g, place.clearing), at: place.clearing }];
}

/** Law 18.5.1.3: craft a card with the Acting Captain, or take an item from somebody who is there. */
export function filchOptions(g: Game, seat: Seat): Choices {
  const place = actingAt(g, seat);
  if (place?.at !== 'clearing') return unavailable('filch', 'Your Captain is not in a clearing.', LAW);
  const crafts = craftOptions(g, seat, captainCrafts(g, seat)).options.map((o) => ({
    ...o,
    action: 'filch',
  }));
  const items = enemyPlayersOf(g, seat)
    .filter((who) => isPresent(g, place.clearing, who))
    .flatMap((who) =>
      // Two of a kind are the same.
      [...new Map(craftedItems(g, who).map((x) => [x.item, x])).values()].map(
        ({ id, item }): Option => ({
          id: `take:${who}:${id}`,
          action: 'filch',
          label: `Take the ${item} from`,
          subject: { type: 'item', id, item },
          from: { at: 'items', seat: who },
          to: { at: 'items', seat },
          target: who,
        }),
      ),
    );
  return orElse([...crafts, ...items], () =>
    unavailable('filch', 'No enemy there has crafted items, and no card needs just this clearing.', LAW),
  );
}

export function takeFilch(c: Ctx, seat: Seat, o: Option) {
  c.emit({ type: 'named', seat, name: 'Filch' });
  if (isActing(c, seat, 'thief')) c.push('knaves.thief', 'ask');
  if (o.subject?.type === 'item' && o.target !== undefined) {
    const { id, item } = o.subject;
    return c.emit({
      type: 'itemMoved',
      item: { id, item },
      from: { zone: 'seat', seat: o.target },
      to: { zone: 'seat', seat },
    });
  }
  say(c, seat, { type: 'filching', isOn: true });
  c.push('knaves.filched', 'done');
  craftCard(c, seat, o, captainCrafts(c, seat));
}
/** Once the card is resolved, items score again. */
export const filched: FrameHandler = {
  enter(c) {
    c.pop();
    say(c, c.s.turn.seat, { type: 'filching', isOn: false });
  },
};
/** Law 23.1.2. */
export const thief: FrameHandler = {
  enter(c, f) {
    const { seat } = c.s.turn;
    const moves = f.step === 'ask' ? captainMoves(c, seat) : [];
    if (moves.length === 0) return c.pop();
    c.ask({
      seat,
      kind: 'knaves.thief',
      lawRef: '23.1.2',
      prompt: 'Move the Thief after the Filch?',
      options: [...moves, { id: 'stay', action: 'stay', label: 'Stay there' }],
      unavailable: [],
    });
  },
  answer(c, _f, { seat }, o, param) {
    c.pop();
    if (o.action === 'move') takeCaptainMove(c, seat, o, param);
  },
};
