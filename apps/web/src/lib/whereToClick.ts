import { type Decision, findCard, type Option, type PlayerView, type Seat } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { sortOf, usedCard, usedLandmark, verbOf } from './choiceText.ts';
import {
  cardOfThing,
  clearingOfThing,
  emptyDraft,
  isGivingUp,
  isNextStep,
  isWayOut,
  marksFor,
  type Stage,
  stageOf,
  type Thing,
  takenFrom,
  thingOf,
} from './choose.ts';
import { asksWhichWarriors, hasPieceFor } from './drop.ts';
import { isMine } from './hirelings.ts';
import { join, type Names } from './names.ts';
import {
  asksWhom,
  isAskedOnMap,
  isOnTable,
  isPieceOnMap,
  onOwnBoard,
  openHandWith,
  whoseBoard,
} from './onTable.ts';
import { factionAt } from './seats.ts';

/* Says in words which part of the table answers a question, for someone who doesn't know yet where to look. */

/** Such as "among your supporters", which lie where the hand was once they are asked about. */
function ownCards(card: string, view: PlayerView, names: Names): string {
  if (view.hand.includes(card)) return 'in your hand';
  const open = openHandWith(view, card);
  if (open) {
    const { market, piles } = factionUi(open.faction);
    return `in ${names.seat(open.seat)}'s ${market ? piles[market] : 'hand'}`;
  }
  const { secretPiles = [], piles } = factionUi(factionAt(view, view.you));
  const [pile] = secretPiles;
  return pile ? `among your ${piles[pile]}` : 'beside your hand';
}

/** Without what follows a colon, which is what it leads to. */
export const clickOnBoard = (label: string) => `Click “${label.split(':')[0]}” on your board.`;

const ON_BOARD = 'what has a violet edge on your board';
const ANYTHING = 'anything with a violet edge';
/** Said where the edge is on the warriors who can go, such as "warriors or the warlord". */
function whoWithEdge(options: readonly Option[], names: Names): string {
  const leaders = new Set(
    options.flatMap(({ subject: s }) => (s?.type === 'piece' ? [oneOf(s, names)] : [])),
  );
  return `warriors${leaders.size === 1 ? ` or ${[...leaders][0]}` : ''} with a violet edge`;
}
const PLACE = /^a (clearing|forest) with/;

const oneOf = ({ seat, name }: { seat: Seat; name: string }, names: Names): string =>
  factionUi(names.faction(seat)).pieces[name]?.one ?? 'a piece';

function placeOf(o: Option, view: PlayerView, names: Names, isOnMap: boolean): string {
  if (o.subject?.type === 'path')
    return `a ${o.action === 'openPath' ? 'closed path' : 'path'} with a violet edge`;
  const own = view.seats.find((s) => s.seat === view.you);
  // A card that lies beside the map is taken by clicking what pays for it.
  const card = [o.subject?.type === 'card' ? o.subject.card : null, o.card, ...(o.spends ?? [])].find(
    (x) => x && isOnTable({ id: o.id, action: '', label: '', card: x }, view),
  );
  if (own?.play.some((x) => o.action === `use:${x}`))
    return 'a card with a violet edge under Crafted on your board';
  if (o.from?.at === 'play' && o.from.seat !== view.you)
    return `a crafted card with a violet edge on ${names.seat(o.from.seat)}'s board`;
  if (isMine(view, o.action) || o.hireling !== undefined) return 'a hireling with a violet edge above';
  if (o.action === 'takeItem' && o.from?.at === 'items')
    return `an item with a violet edge beside ${names.seat(o.from.seat)}'s name`;
  if (onOwnBoard(view).includes(o.action)) return ON_BOARD;
  if (card) return `a card with a violet edge ${ownCards(card, view, names)}`;
  if (o.subject?.type === 'item' || o.costs?.some((c) => c.subject.type === 'item'))
    return 'an item with a violet edge on your board';
  if (isPieceOnMap(o) && o.from?.at === 'forest')
    return `a ${sortOf([o], names)} with a violet edge on the map`;
  if (isAskedOnMap(o) && o.subject?.type === 'piece' && o.subject.seat !== view.you)
    return `${oneOf(o.subject, names)} with a violet edge on the map`;
  // Where a building goes is asked once it is chosen, if something else could be done as well.
  if (!isOnMap && o.subject?.type === 'piece' && o.subject.seat === view.you && o.to?.at === 'clearing')
    return `${oneOf(o.subject, names)} with a violet edge on your board`;
  // A pawn moves by a click on where it goes.
  const at = o.subject?.type === 'pawn' && o.to ? [o.to.at] : [o.from?.at, o.to?.at];
  if (at.includes('clearing')) return 'a clearing with a violet edge';
  if (at.includes('forest')) return 'a forest with a violet edge';
  return 'what has a violet edge on the table';
}

/** For the next part of a choice that was begun, when it is on the table. */
export function whereToClickNext(stage: Stage, view: PlayerView, names: Names): string {
  if (stage.at !== 'choose') return 'What you can choose has a violet edge.';
  const [asked] = view.decisions;
  if (asked && asksWhichWarriors(asked, stage))
    return `Click ${whoWithEdge(
      stage.choices.flatMap((c) => c.options),
      names,
    )}.`;
  const options = stage.choices.map((c) => c.options[0]);
  const at = clearingOfThing(stage.known.to ?? '');
  const sort = sortOf(options, names);
  if (stage.facet !== 'to' && options.every(isPieceOnMap)) {
    const isThere = options.every((o) => o.from?.at === 'clearing' && o.from.clearing === at);
    return `Click a ${sort} with a violet edge ${at && isThere ? `in ${names.shortClearing(at)}` : 'on the map'}.`;
  }
  const isIn = (kind: string) => options.every((o) => o[stage.facet === 'to' ? 'to' : 'from']?.at === kind);
  if (stage.facet === 'from' || stage.facet === 'to') {
    if (isIn('market')) return 'Click a card with a violet edge at the Black Market.';
    return `Click a ${isIn('clearing') ? 'clearing' : isIn('forest') ? 'forest' : 'clearing or forest'} with a violet edge.`;
  }
  const [card] = options.map((o) =>
    o.subject?.type === 'card' ? o.subject.card : stage.facet === 'card' ? o.card : undefined,
  );
  return card
    ? `Click a card with a violet edge ${ownCards(card, view, names)}.`
    : options.every((o) => o.to?.at === 'clearing') && !stage.known.to
      ? options.every((o) => o.from?.at === 'clearing')
        ? 'Click a clearing with a violet edge.'
        : `Click a ${sort ?? 'piece'} on your board, or a clearing, with a violet edge.`
      : `Click ${sort ? `a ${sort} with` : 'what has'} a violet edge on your board.`;
}

/** Null when only buttons will do. */
export function whereToClick(d: Decision, view: PlayerView, names: Names): string | null {
  if (asksWhom(d)) {
    const where = 'Click a faction board with a violet edge.';
    // The name of a player is to follow, as in "Extra card for", "Force to attack:" and "Battle".
    const labels = new Set(d.options.filter((o) => o.target !== undefined).map((o) => o.label));
    const [label = ''] = labels;
    if (labels.size !== 1) return where;
    if (label.endsWith(' to attack:')) return `${label.replace(/ to attack:$/, ' whom to attack?')} ${where}`;
    return /^Battle$| (to|of|from|for|with)$/.test(label) ? `${label} whom? ${where}` : where;
  }
  const all = d.options.filter((o) => !isWayOut(o.action) && isOnTable(o, view));
  // Giving up has a button of its own on the board, which needs no pointing out while something else will do.
  const options = all.every(isGivingUp) ? all : all.filter((o) => !isGivingUp(o));
  const [only] = options;
  const theirs = options.map((o) => whoseBoard(view, o.action));
  // Such as a plot to guess.
  const token = only && theirs[0] && options.every(isAskedOnMap) && only.subject;
  if (token && token.type === 'piece') {
    return `Click ${oneOf(token, names)} with a violet edge on the map.`;
  }
  if (only && theirs[0] && theirs.every((s) => s === theirs[0]))
    return `Click what you want on ${names.seat(theirs[0].seat)}'s board.`;
  const { legal } = marksFor(d, emptyDraft);
  // Pieces that can do it have the edge as well, and so do places.
  const isOnMapToo = (some: Option[]) =>
    hasPieceFor(d, some) || some.some((o) => [o.from, o.to].some((p) => p && legal.has(thingOf(p))));
  const onBoardOrMap = (some: Option[]) =>
    isOnMapToo(some) ? ANYTHING : 'one with a violet edge on your board';
  const own = view.seats.find((s) => s.seat === view.you);
  if (only && options.every((o) => o.label === only.label) && onOwnBoard(view).includes(only.action))
    return clickOnBoard(only.label);
  const [card, ...others] = new Set(options.map((o) => usedCard(o.action)));
  const isOnMap = [...legal].some((thing) => clearingOfThing(thing));
  const who = asksWhichWarriors(d, stageOf(d, emptyDraft)) ? whoWithEdge(options, names) : null;
  if (card && others.length === 0)
    return `To use ${findCard(card)?.name}, click ${who ?? (isOnMap ? 'a clearing with a violet edge' : 'it under Crafted on your board')}.`;
  if (who) return clickTo(options, view, names, who);
  // On your turn an action, a piece or a card may begin it, and places have no violet edge yet.
  if (options.length > 0 && d.kind === 'turn.action') {
    // Few want to pay for one. With nothing else left, most go on.
    const next = d.options.find((o) => isNextStep(d, o.action));
    if (next && options.every((o) => /Dominance$/.test(o.action)))
      return `${clickOnBoard(next.label)} ${clickTo(options, view, names, 'a card with a violet edge in your hand')}`;
    const isFromHand = options.every((o) => o.subject?.type === 'card' && view.hand.includes(o.subject.card));
    const elsewhere = isFromHand ? 'a card with a violet edge in your hand' : ANYTHING;
    const { onBoard } = factionUi(own?.faction ?? '');
    if (options.every((o) => o.action === only?.action && onBoard?.includes(o.action)))
      return clickTo(options, view, names, onBoardOrMap(options));
    if (isOnMap) return clickTo(options, view, names, 'a clearing with a violet edge');
    if (options.every((o) => o.subject?.type === 'path'))
      return clickTo(options, view, names, 'a closed path with a violet edge');
    // What a faction does has a button on its board, next to whatever else can begin it.
    const isPrinted = (o: Option) =>
      o.hireling === undefined && !usedCard(o.action) && !usedLandmark(o.action) && !isMine(view, o.action);
    const isOneThing = options.every((o) => o.action === only?.action && isPrinted(o));
    return clickTo(
      options,
      view,
      names,
      isOneThing && !isFromHand && !isOnMapToo(options) ? ON_BOARD : elsewhere,
    );
  }
  const from = [...new Set(options.map((o) => o.from?.at === 'clearing' && o.from.clearing))];
  const isMove = options.every((o) => o.subject?.type === 'warrior' && o.to?.at === 'clearing');
  if (from.length === 1 && from[0]) {
    // Banished warriors all go to one place, and are somebody else's (Law 17.6.1.1).
    if (only?.subject?.type === 'warrior' && options.every((o) => o.action === 'sendAway')) {
      const places = new Set(options.map((o) => o.to?.at));
      return `To send ${names.seat(only.subject.seat)}'s warriors away from ${names.shortClearing(from[0])}, click a ${[...places].sort().join(' or ')} with a violet edge.`;
    }
    if (isMove) return `To move from ${names.shortClearing(from[0])}, click a clearing with a violet edge.`;
  }
  // Such as where a prisoner is taken, or where the Thief gets away to.
  if (from.length === 1 && from[0] && options.every((o) => o.to?.at === 'forest')) {
    const [what = '', other] = new Set(options.map((o) => o.label));
    const where = 'click a forest with a violet edge.';
    return other ? `C${where.slice(1)}` : `To ${what[0]?.toLowerCase()}${what.slice(1)}, ${where}`;
  }
  // Such as a Dash that goes on, where it is clear who moves.
  const starts = new Set(options.map((o) => JSON.stringify(o.from)));
  const ends = new Set(options.map((o) => o.to?.at));
  if (starts.size === 1 && ends.size === 2 && ends.has('clearing') && ends.has('forest'))
    return clickTo(options, view, names, 'a clearing or forest with a violet edge');
  const place = (o: Option) =>
    placeOf(o, view, names, isOnMap || options.every((x) => x.action === only?.action));
  const places = [...new Set(options.map(place))];
  // The edge is on the pieces that can do it, and not on the clearing they are in.
  const isUnlit = (where: string) => !isOnMap && PLACE.test(where);
  const isArmy = ({ subject: s, from: f }: Option) =>
    f?.at === 'clearing' && (s?.type === 'warrior' || (s?.type === 'piece' && s.kind === 'warrior'));
  const onPieces = (some: Option[], where: string) =>
    !hasPieceFor(d, some) ? where : some.every(isArmy) ? whoWithEdge(some, names) : ANYTHING;
  // "To place Loyalists, click a clearing with a violet edge. To gain a Loyalist, click ..."
  const each = [...Map.groupBy(options, (o) => o.action).values()].map((same) => {
    const [where = '', another] = new Set(same.map(place));
    const at = where === ON_BOARD ? onBoardOrMap(same) : isUnlit(where) ? onPieces(same, where) : where;
    return another ? '' : clickTo(same, view, names, at);
  });
  if (each.length === 2 && places.length === 2 && each.every((text) => text.startsWith('To ')))
    return each.join(' ');
  if (places.length === 2 && places.every((p) => PLACE.test(p)))
    return clickTo(options, view, names, 'a clearing or forest with a violet edge');
  if (places.length === 0) return null;
  const isElsewhere = (p: string) => p.endsWith(' on your board') || isUnlit(p);
  if (places.some(isElsewhere) && hasPieceFor(d, options)) return clickTo(options, view, names, ANYTHING);
  // The same can be begun at a piece on the map.
  const isBoth =
    places[0] === ON_BOARD &&
    (isOnMapToo(options) || options.some((o) => isAskedOnMap(o) || isPieceOnMap(o)));
  if (places.length > 2 || (isBoth && places.length === 1 && new Set(options.map((o) => o.action)).size > 1))
    return `Click ${ANYTHING}.`;
  if (places.length === 1 && places[0] === ON_BOARD && new Set(options.map((o) => o.action)).size === 1)
    return clickTo(options, view, names, onBoardOrMap(options));
  return clickTo(options, view, names, places.join(' or '));
}

/** With what the click does, where everything does the same: "To recruit, click a clearing with a violet edge." */
function clickTo(options: Option[], view: PlayerView, names: Names, where: string): string {
  const own = view.seats.find((s) => s.seat === view.you);
  const [action, ...others] = new Set(options.map((o) => o.action));
  const couldMeanAnything = /^(anything|one|what|warriors|a (clearing|forest|card|closed path)) /.test(where);
  const verb =
    own && action && others.length === 0 && couldMeanAnything
      ? verbOf(action, factionAt(view, view.decisions[0]?.as ?? view.you))
      : null;
  // The question can only say where the receiver is.
  const [receiver, ...more] = new Set(options.map((o) => (o.to?.at === 'hand' ? o.to.seat : null)));
  if (action === 'give' && receiver !== null && receiver !== undefined && more.length === 0)
    return `To give a card to ${names.seat(receiver)}, click ${where}.`;
  return verb ? `To ${verb[0]?.toLowerCase()}${verb.slice(1)}, click ${where}.` : `Click ${where}.`;
}

/** Such as "relic". */
function sortOfThing(thing: Thing, names: Names): string | undefined {
  const [type, , name = '', seat] = thing.split(':');
  return type === 'piece' ? factionUi(names.faction(Number(seat))).pieces[name]?.sort : undefined;
}

/** For as many of these things as are asked for, all of them on the table. */
export function whereToClickThem(
  decision: Decision,
  things: { thing: Thing }[],
  view: PlayerView,
  names: Names,
  total: string,
): string {
  const isOnMap = decision.kind.startsWith('battle.') || takenFrom(decision) !== null;
  const places = things.map(({ thing }) => {
    const card = cardOfThing(thing);
    if (card) return ownCards(card, view, names);
    if (clearingOfThing(thing) || thing.startsWith('piece:')) return 'on the map';
    return thing.startsWith('item:') || !isOnMap ? 'on your board' : 'on the map';
  });
  const kinds = new Set(things.map(({ thing }) => thing.split(':')[0]));
  const arePieces = isOnMap && [...kinds].every((kind) => kind === 'piece' || kind === 'warrior');
  const noun =
    ['card', 'item', 'clearing', 'warrior'].find((kind) => kinds.size === 1 && kinds.has(kind)) ??
    (arePieces ? 'piece' : undefined);
  const [sort, ...others] = new Set(things.map(({ thing }) => sortOfThing(thing, names)));
  const what =
    sort && others.length === 0
      ? ` ${sort}${total === '1' ? '' : 's'}`
      : noun
        ? ` ${noun}${total === '1' ? '' : 's'}`
        : '';
  return `Click ${total}${what} ${join([...new Set(places)])}.`;
}
