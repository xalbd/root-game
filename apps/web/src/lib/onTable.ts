import { type Decision, type Option, type PlayerView, playsLike, type SeatView } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import {
  cardOfThing,
  cardThing,
  emptyDraft,
  isSpread,
  isWayOut,
  type Stage,
  spreadOf,
  stageOf,
  type Thing,
  thingOf,
} from './choose.ts';
import { asksWhichWarriors } from './drop.ts';
import { isMine, isOneOfSeveral } from './hirelings.ts';

/*
 * What can be answered by touching the table itself. Whatever can't gets a button, so nothing is ever out of reach.
 * `ui/reach.test.tsx` plays random games to check that this is true.
 */

const ownSeat = (view: PlayerView): SeatView | undefined => view.seats.find((s) => s.seat === view.you);
const hasBoard = (seat: SeatView | undefined) =>
  seat !== undefined && factionUi(seat.faction).Board !== undefined;

/** The hand, and cards that only their owner may look at. */
function ownsCard(view: PlayerView, card: string): boolean {
  const own = ownSeat(view);
  const secret = (own && factionUi(own.faction).secretPiles) ?? [];
  return view.hand.includes(card) || secret.some((pile) => own?.piles[pile]?.cards?.includes(card));
}

/** On whose board this action is, if it is there for the others. */
export const whoseBoard = (view: PlayerView, action: string): SeatView | undefined =>
  view.seats.find((s) => s.seat !== view.you && factionUi(s.faction).forOthers?.[action]);

/** Whose hand or market lies open with this card in it, if that is another player. */
export const openHandWith = (view: PlayerView, card: string): SeatView | undefined =>
  view.seats.find((s) => {
    const market = s.piles[factionUi(s.faction).market ?? '']?.cards;
    return s.seat !== view.you && (s.hand?.includes(card) || market?.includes(card));
  });

export function isThingOnTable(thing: Thing, view: PlayerView): boolean {
  if (/^(clearing|forest|path):/.test(thing)) return true;
  const card = cardOfThing(thing);
  if (card) return ownsCard(view, card) || openHandWith(view, card) !== undefined;
  const own = ownSeat(view);
  if (!own || !hasBoard(own)) return false;
  if (thing.startsWith('item:'))
    return own.items.some((i) => thingOf({ type: 'item', id: i.id, item: i.item }) === thing);
  // On the map in a battle, or else beside the player's board.
  return /^(piece|warrior):/.test(thing);
}

/** Whether the piece that an option is about already stands on the map, such as one that makes way for another. */
export const isPieceOnMap = ({ subject, from }: Option) =>
  subject?.type === 'piece' &&
  subject.kind !== 'warrior' &&
  (from?.at === 'clearing' || from?.at === 'forest');

/** Whether it is about a token on the map, which is clicked itself (`ui/TokenAsked.tsx`). */
export const isAskedOnMap = ({ subject, from, to }: Option) =>
  subject?.type === 'piece' && subject.kind === 'token' && from === undefined && to?.at === 'clearing';

/** Whether it is about what is printed on a faction's own board. A card that lets them move, say, or a hireling isn't. */
export const isOwnDoing = ({ kind, as }: Decision, faction: string): boolean =>
  as === undefined && (kind === 'turn.action' || kind.startsWith(`${playsLike(faction)}.`));

/** What can be done by clicking on the player's own board. */
export function onOwnBoard(view: PlayerView): readonly string[] {
  const own = ownSeat(view);
  const [decision] = view.decisions;
  return (own && decision && isOwnDoing(decision, own.faction) && factionUi(own.faction).onBoard) || [];
}

/** Whether there is something on the table to click for this. */
export function isOnTable(o: Option, view: PlayerView): boolean {
  const own = ownSeat(view);
  if (!own || !hasBoard(own)) return false;
  if (onOwnBoard(view).includes(o.action) || whoseBoard(view, o.action)) return true;
  // Somebody else's crafted card, on their board.
  if (o.from?.at === 'play' && o.from.seat !== view.you) return true;
  if (o.hireling !== undefined) return true;
  // A click on its card can only mean one thing.
  if (isMine(view, o.action)) return !isOneOfSeveral(view, o.action);
  if (own.play.some((card) => o.action === `use:${card}`) || o.action === 'takeItem') return true;
  const cards = [o.card, ...(o.spends ?? [])].flatMap((card) => (card ? [cardThing(card)] : []));
  const places = [o.from, o.to].flatMap((p) =>
    p?.at === 'clearing' || p?.at === 'forest' ? [thingOf(p)] : [],
  );
  const used = (o.costs ?? []).flatMap((c) => (c.subject.type === 'item' ? [thingOf(c.subject)] : []));
  const subject = o.subject && o.subject.type !== 'warrior' ? [thingOf(o.subject)] : [];
  const spread = isSpread(o.param) ? spreadOf(o.param, {}).map((s) => s.thing) : [];
  return [...subject, ...cards, ...places, ...used, ...spread].some((thing) => isThingOnTable(thing, view));
}

/** Whether all that is asked is which player. Then their faction boards are framed (`ui/SeatCard.tsx`). */
export function asksWhom(d: Decision): boolean {
  const stage = stageOf(d, emptyDraft);
  return stage.at === 'choose' && stage.facet === 'target';
}

/** What needs a button of its own while the list of all choices is closed. */
export const offTable = (d: Decision, view: PlayerView): Option[] =>
  d.options.filter(
    (o) => !isWayOut(o.action) && !isOnTable(o, view) && !(asksWhom(d) && o.target !== undefined),
  );

/** Whether the next click belongs on the map, a card or the board, where whatever will do is lit. */
export function isAnsweredOnTheTable(stage: Stage, view: PlayerView): boolean {
  if (stage.at === 'start') return true;
  if (stage.at === 'look') return stage.choices.length === 0;
  if (stage.at !== 'choose') return false;
  const [decision] = view.decisions;
  if (decision && asksWhichWarriors(decision, stage)) return true;
  const { facet, choices } = stage;
  return choices.every(({ picks }) => {
    const thing = picks[facet] ?? '';
    if (facet === 'from' || facet === 'to') return /^(clearing|forest|market):/.test(thing);
    if (facet !== 'subject' && facet !== 'card') return false;
    return !thing.startsWith('warrior:') && isThingOnTable(thing, view);
  });
}
