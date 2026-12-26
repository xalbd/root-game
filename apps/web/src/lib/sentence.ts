import {
  getLandmark,
  type Hits,
  type ItemZone,
  type Location,
  type PublicEvent,
  type Seat,
  type Zone,
} from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { isDiscarded, isDiscardPile } from './discards.ts';
import { isHireling } from './hirelings.ts';
import { count, ITEMS_IN_TEXT, join, type Names, upper, warriors } from './names.ts';
import { cardOfBox } from './onCards.ts';

type Of<T extends PublicEvent['type']> = Extract<PublicEvent, { type: T }>;

/** A sentence for the log, or null when another line already says it. */
export function sentence(e: PublicEvent, names: Names, previous?: PublicEvent): string | null {
  const { seat, clearing, card } = names;
  switch (e.type) {
    case 'turnStarted':
      return `Turn ${e.number}: ${seat(e.seat)}`;
    case 'cardMoved':
      if (previous?.type === 'ambushPlayed' && previous.card === e.card) return null;
      if (previous?.type === 'cardCrafted' && previous.card === e.card) return null;
      return cardSentence(e, names);
    case 'deckShuffled':
      // The deck that the frog cards go into, which the line before says.
      return previous?.type === 'pondOpened' || e.keepsDiscard
        ? null
        : 'The discarded cards were shuffled into a new deck.';
    case 'draftDealt':
      return `Factions to choose from: ${join(e.cards.map((x) => factionUi(x.faction).name))}.`;
    case 'factionDrafted':
      return `${seat(e.seat)} chose the ${factionUi(e.faction).name}.`;
    case 'pondOpened':
      return `The ${e.cards.length} frog cards were shuffled into the deck.`;
    case 'pileShuffled':
      return `${seat(e.seat)}'s ${pileName({ zone: 'pile', ...e }, names)} was shuffled.`;
    case 'clearingScorched':
      return `${seat(e.seat)} left the torch in ${clearing(e.at)}. Nothing can be placed or moved there any more.`;
    case 'handShown': {
      const what = e.cards === null ? '' : `: ${e.cards.length ? join(e.cards.map(card)) : 'no cards'}`;
      return `${seat(e.seat)} showed ${seat(e.to)} their hand${what}.`;
    }
    case 'piecesPlaced':
      return `${seat(e.seat)} placed ${names.pieces(e)} in ${clearing(e.at)}.`;
    case 'forestsFilled': {
      const [first, ...others] = e.tokens;
      if (!first) return null;
      const what = names.pieces({ seat: e.seat, kind: 'token', name: first.name, count: 1 });
      const sort = factionUi(names.faction(e.seat)).pieces[first.name]?.sort ?? 'token';
      return others.length === 0
        ? `${seat(e.seat)}'s ${what.replace(/^an? /, '')} was put into forest ${first.forest}.`
        : `${seat(e.seat)} placed ${count(e.tokens.length, sort)} in the forests.`;
    }
    case 'warriorsCamped': {
      const n = Math.abs(e.count);
      const what = names.pieces({ ...e, kind: 'warrior', count: n });
      const { roams } = factionUi(names.faction(e.seat));
      if (e.count > 0) return `${seat(e.seat)} placed ${what} in forest ${e.forest}.`;
      return roams
        ? `${seat(e.seat)} took ${what} from forest ${e.forest}.`
        : `${n} of ${seat(e.seat)}'s warriors in forest ${e.forest} ${n === 1 ? 'is' : 'are'} free again.`;
    }
    case 'tokenTurned': {
      const side = (name: string) => names.pieces({ seat: e.seat, kind: 'token', name, count: 1 });
      const [from, to, where] = [side(e.from), side(e.to), locationName(e.at, names)];
      const what = e.by === undefined ? from : `${seat(e.seat)}'s ${from.replace(/^an? /, '')}`;
      const who = seat(e.by ?? e.seat);
      // "a tablet" that turns out to be "a tablet worth 3"
      return to.startsWith(`${from} `)
        ? `${who} turned over ${what} in ${where}: it is${to.slice(from.length)}.`
        : `${who} turned ${what} in ${where} into ${to}.`;
    }
    case 'piecesMoved':
      return moveSentence(e, names);
    case 'piecesRemoved':
      return removalSentence(e, names);
    case 'pawnPlaced':
      return `${seat(e.seat)}${isHireling(names.faction(e.seat)) ? '' : "'s pawn"} was placed in ${locationName(e.at, names)}.`;
    case 'warriorsBoxed': {
      const [what, n] = [factionUi(names.faction(e.seat)).boxed, Math.abs(e.count)];
      if (what)
        return `${seat(e.seat)} ${e.count > 0 ? (what.came ?? 'gained') : (what.gone ?? 'lost')} ${count(n, what.one, what.many)}.`;
      return e.count > 0
        ? `${seat(e.seat)} put ${warriors(n)} on their faction board.`
        : `${seat(e.seat)} lost ${warriors(n)} from their faction board.`;
    }
    case 'warriorsKept':
      return keptSentence([e], names, previous);
    case 'itemMoved':
      return itemSentence(e, names);
    case 'itemsChanged':
      return changeSentence(e, names);
    case 'ruinRemoved':
      if (previous?.type === 'itemMoved' && previous.from.zone === 'ruin') return null;
      return `The ruin in ${clearing(e.at)} is gone.`;
    case 'ruinKept':
      return `${seat(e.seat)} took nothing, because they already have that item from another ruin. The ruin in ${clearing(e.at)} stays.`;
    case 'ruinSeen': {
      const found = e.items ? ` and saw ${join(e.items.map((x) => `a ${x}`))}` : '';
      return `${seat(e.seat)} looked under the ruin in ${clearing(e.at)}${found}.`;
    }
    case 'cardCrafted':
      return `${seat(e.seat)} crafted ${card(e.card)}.`;
    case 'abilityUsed': {
      if (e.card !== null) return `${seat(e.seat)} used ${card(e.card)}.`;
      // What happens at the Black Market says so itself.
      return e.key === 'rabbittown' ? `${seat(e.seat)} used Rabbittown.` : null;
    }
    case 'landmarksDealt':
      return `${upper(join(e.dealt.map((id) => getLandmark(id).called)))} ${e.dealt.length === 1 ? 'was' : 'were'} dealt.`;
    case 'landmarkPlaced':
      return `${seat(e.seat)} placed ${getLandmark(e.landmark).called} in ${clearing(e.at)}.`;
    case 'marketStocked':
      return `${upper(count(e.count, 'card'))} from the deck ${e.count === 1 ? 'lies' : 'lie'} face down at the Black Market.`;
    case 'marketSwapped':
      return e.gives === null || e.takes === null
        ? `${seat(e.seat)} swapped a card at the Black Market.`
        : `${seat(e.seat)} left ${card(e.gives)} at the Black Market and took ${card(e.takes)}.${factionUi(names.faction(e.seat)).openHand ? '' : ' Only you see which.'}`;
    case 'hirelingEarned':
      return `${seat(e.seat)} reached space ${e.space} and will hire a hireling at the end of their turn.`;
    case 'hirelingHired': {
      const { gold, red } = e.pips;
      const dice =
        e.count === gold + red
          ? `${gold + red}`
          : `${gold}, without the red pips because ${seat(e.seat)} leads`;
      const who = `the ${plain(factionUi(names.faction(e.hireling)).name)}`;
      const rolled = `rolled ${dice}: they stay for ${count(e.count, 'more turn')}.`;
      // Law 22.1.3: the new controller rolls.
      return e.from === null
        ? `${seat(e.seat)} hired ${who} and ${rolled}`
        : `${seat(e.from)} gave ${seat(e.seat)} ${who}. ${seat(e.seat)} ${rolled}`;
    }
    case 'hirelingTired':
      return null;
    case 'battleStarted':
      return `${seat(e.attacker)} attacked ${seat(e.defender)} in ${clearing(e.at)}.`;
    case 'battleJoined':
      return e.defends === undefined
        ? `${seat(e.seat)}'s warriors fight for ${seat(e.attacker)}.`
        : `${seat(e.seat)}'s warriors help to defend ${seat(e.defends)}.`;
    case 'ambushPlayed':
      return e.foil
        ? `${seat(e.seat)} foiled the ambush with ${card(e.card)}.`
        : `${seat(e.seat)} ambushed with ${card(e.card)}${e.hits === undefined ? '' : `, for ${count(e.hits, 'hit')}`}.`;
    case 'ambushDeclined':
      return e.foil ? `${seat(e.seat)} did not foil the ambush.` : `${seat(e.seat)} played no ambush.`;
    case 'diceRolled': {
      const limit = (of: Seat) => factionUi(names.faction(of)).limit?.by;
      const [high, low] = [Math.max(...e.dice), Math.min(...e.dice)];
      return [
        `Dice: ${high} and ${low}.`,
        hitSentence(
          `${seat(e.attacker)} attacks`,
          limit(e.attacker),
          e.hits.attacker,
          e.defenseless ? seat(e.defender) : undefined,
        ),
        hitSentence(`${seat(e.defender)} defends`, limit(e.defender), e.hits.defender),
      ].join(' ');
    }
    case 'hitsCounted':
      return `${seat(e.attacker)} deals ${count(e.hits.attacker, 'hit')}, ${seat(e.defender)} deals ${count(e.hits.defender, 'hit')}.`;
    case 'scored':
      return e.points < 0
        ? `${seat(e.seat)} lost ${count(-e.points, 'point')} to ${e.reason}.`
        : `${seat(e.seat)} scored ${count(e.points, 'point')} for ${e.reason}${e.reason.endsWith('!') ? '' : '.'}`;
    case 'ruleTreated':
      return `${clearing(e.at)} counts as ruled by ${seat(e.seat)} during their next action.`;
    case 'victoryChanged':
      return e.victory.type === 'coalition'
        ? `${seat(e.seat)} formed a coalition with ${seat(e.victory.with)}.`
        : e.victory.type === 'dominance' && e.victory.keepsScore
          ? `${seat(e.seat)} can now win by dominance too, and still scores points.`
          : `${seat(e.seat)} no longer scores points, and wins by dominance.`;
    case 'pathOpened': {
      const [a = '', b = ''] = e.path.split('-');
      return `${seat(e.seat)} opened the path between ${clearing(a)} and ${clearing(b)}.`;
    }
    case 'gameWon':
      return `${join(e.winners.map(seat))} won the game!`;
    case 'named': // goes in front of the next sentence
    case 'phaseStarted':
    case 'battleEnded':
    case 'startingClearing':
    case 'craftersActivated':
    case 'pileFilled':
    case 'ruinsFilled':
    case 'ferryMoved': // said with the move
    case 'warriorsReturned':
      return null;
    case 'faction':
      return factionUi(e.faction).sentence(e.event, wordsFor(e.seat, names));
    default:
      // A page that was open before an update can get events that it doesn't know.
      e satisfies never;
      return null;
  }
}

/** Without the article that some of them have on their card: "The Exile". */
const plain = (name: string) => name.replace(/^The /, '');
const wordsFor = (of: Seat, { seat, card, clearing }: Names) => ({
  seat: seat(of),
  player: seat,
  card,
  clearing,
});
function keptSentence(run: Of<'warriorsKept'>[], names: Names, previous?: PublicEvent): string | null {
  const [first] = run;
  if (!first) return null;
  const onCard = cardOfBox(first.to ?? first.from);
  if (onCard) {
    const what = count(
      run.reduce((n, e) => n + e.count, 0),
      'warrior',
    );
    const card = `${names.seat(first.seat)}'s ${onCard}`;
    return first.to === null ? `${what} on ${card} went back to the supply.` : `${what} went onto ${card}.`;
  }
  return factionUi(names.faction(first.seat)).kept?.(run, wordsFor(first.seat, names), previous) ?? null;
}

/** One sentence for each player: "Ana lost 2 warriors and a sawmill in Fox 1." */
function removalSentence({ cause, pieces }: Of<'piecesRemoved'>, names: Names): string {
  const [verb, where] = cause === 'cost' ? ['spent', 'from'] : ['lost', 'in'];
  return [...Map.groupBy(pieces, (p) => p.seat)]
    .map(([seat, lost]) => {
      const [first] = lost;
      // Such as wood that was brought together from several clearings.
      if (
        first &&
        lost.length > 1 &&
        lost.every((p) => p.count === 1 && p.kind === first.kind && p.name === first.name)
      ) {
        const places = [...new Set(lost.map((p) => names.clearing(p.at)))];
        if (places.length === lost.length)
          return `${names.seat(seat)} ${verb} ${names.pieces({ ...first, count: lost.length })} ${where} ${join(places)}.`;
      }
      const byPlace = [...Map.groupBy(lost, (p) => p.at)].map(
        ([at, here]) => `${join(here.map((p) => names.pieces(p)))} ${where} ${names.clearing(at)}`,
      );
      return `${names.seat(seat)} ${verb} ${join(byPlace)}.`;
    })
    .join(' ');
}

const locationName = (l: Location, { clearing }: Names) =>
  l.at === 'clearing' ? clearing(l.clearing) : `forest ${l.forest}`;

function moveSentence({ actor, from, to, pieces: moved, ferry }: Of<'piecesMoved'>, names: Names): string {
  const { seat } = names;
  const way = `from ${locationName(from, names)} to ${locationName(to, names)}`;
  if (isHireling(names.faction(actor)) && moved.every((p) => p.kind === 'pawn' && p.seat === actor))
    return `${seat(actor)} moved ${way}.`;
  const what = moved.map((p) => {
    if (p.kind === 'pawn') return p.seat === actor ? 'their pawn' : `${seat(p.seat)}'s pawn`;
    if (p.name) return names.pieces({ ...p, name: p.name });
    return p.seat === actor
      ? names.pieces({ ...p, kind: 'warrior', name: 'warrior' })
      : `${p.count} of ${seat(p.seat)}'s warriors`;
  });
  return `${seat(actor)} moved ${join(what)} ${way}${ferry ? ' with the Ferry' : ''}.`;
}

/** What was paid for a piece comes before it in the rules, but whoever reads wants to know first what was done. */
function costsLast(events: PublicEvent[], names: Names): PublicEvent[] {
  const sorted: PublicEvent[] = [];
  const isCost = (e: PublicEvent) =>
    isFromPile(e, names) || (e.type === 'piecesRemoved' && e.cause === 'cost');
  for (let i = 0; i < events.length; ) {
    const paid = countWhile(events, i, isCost);
    const placed = paid > 0 ? countWhile(events, i + paid, (e) => e.type === 'piecesPlaced') : 0;
    const end = i + paid + placed;
    sorted.push(...events.slice(i + paid, end), ...events.slice(i, i + paid));
    if (end === i) sorted.push(events[i] as PublicEvent);
    i = Math.max(end, i + 1);
  }
  return sorted;
}
function countWhile(events: PublicEvent[], from: number, is: (e: PublicEvent) => boolean): number {
  const end = events.findIndex((e, i) => i >= from && !is(e));
  return (end < 0 ? events.length : end) - from;
}

/** Setup and drawing repeat one thing many times over, which is easier to read as one sentence. */
export function sentences(happened: PublicEvent[], long: Names): { event: PublicEvent; text: string }[] {
  const names = { ...long, clearing: long.shortClearing };
  const events = costsLast(happened, names);
  const lines: { event: PublicEvent; text: string }[] = [];
  let why = '';
  for (let i = 0; i < events.length; i++) {
    const event = events[i] as PublicEvent;
    const run = [event];
    while (isRepeat(event, events[i + run.length], names)) run.push(events[i + run.length] as PublicEvent);
    const text = run.length > 1 ? repeated(run, names, events[i - 1]) : sentence(event, names, events[i - 1]);
    if (event.type === 'named') why = `${event.name}: `;
    if (text) {
      lines.push({ event, text: why + text });
      why = '';
    }
    i += run.length - 1;
  }
  return lines;
}
const isDraw = (e: PublicEvent): e is Of<'cardMoved'> =>
  e.type === 'cardMoved' && e.from.zone === 'deck' && (e.to.zone === 'hand' || e.to.zone === 'pile');
/** Spent from a faction's own cards. What the Lost Souls lose paid for nothing. */
const isFromPile = (e: PublicEvent, { faction }: Names) =>
  isDiscarded(e, faction) && e.from.zone === 'pile' && !isDiscardPile(e.from, faction);
/** Back to the hand of whoever had put it there. */
const isTakenBack = (e: PublicEvent) =>
  e.type === 'cardMoved' && e.from.zone === 'pile' && e.to.zone === 'hand' && e.from.seat === e.to.seat;
const same = (a: Zone, b: Zone) => JSON.stringify(a) === JSON.stringify(b);
function isRepeat(a: PublicEvent, b: PublicEvent | undefined, { faction }: Names): boolean {
  if (a.type === 'piecesPlaced' && b?.type === 'piecesPlaced') {
    return a.seat === b.seat && a.name === b.name && a.count === b.count;
  }
  if (!b) return false;
  if (a.type === 'warriorsKept' && b.type === 'warriorsKept')
    return (
      a.seat === b.seat &&
      a.to === b.to &&
      (a.from === null) === (b.from === null) &&
      cardOfBox(a.from) === cardOfBox(b.from)
    );
  if (isDiscarded(a, faction) && isDiscarded(b, faction)) return same(a.from, b.from) && same(a.to, b.to);
  if (isTakenBack(a) && isTakenBack(b)) return true;
  return isDraw(a) && isDraw(b) && same(a.to, b.to) && (a.card === null) === (b.card === null);
}
function repeated(run: PublicEvent[], names: Names, previous?: PublicEvent): string | null {
  const [first] = run;
  if (first?.type === 'warriorsKept')
    return keptSentence(
      run.filter((e) => e.type === 'warriorsKept'),
      names,
      previous,
    );
  if (first?.type === 'piecesPlaced') {
    const at = run.flatMap((e) => (e.type === 'piecesPlaced' ? [e.at] : []));
    const times = [...Map.groupBy(at, (x) => x)].map(([id, { length }]) => [id, length] as const);
    const all = times.every(([, n]) => n === times[0]?.[1]) ? (times[0]?.[1] ?? 1) : 1;
    const places = times.map(([id, n]) =>
      n > all ? `${names.clearing(id)} (${n} times)` : names.clearing(id),
    );
    const where = places.length > 4 ? `each of ${places.length} clearings` : join(places);
    return `${names.seat(first.seat)} placed ${names.pieces({ ...first, count: first.count * all })} in ${where}.`;
  }
  const cards = run.flatMap((e) => (e.type === 'cardMoved' ? [e] : []));
  const known = cards.flatMap((e) => (e.card === null ? [] : [names.card(e.card)]));
  const what = known.length > 0 ? join(known) : `${cards.length} cards`;
  return cards[0] ? cardSentence(cards[0], names, what) : '';
}

function hitSentence(
  who: string,
  limit: string | undefined,
  { rolled, capped, stoppedBy, extra }: Hits,
  defenseless?: string,
): string {
  const notes = [
    stoppedBy && rolled > 0 && `none of the ${rolled} rolled, because of ${stoppedBy}`,
    !stoppedBy &&
      capped < rolled &&
      `${capped === 0 ? 'none' : `only ${capped}`} of the ${rolled} rolled, limited by ${limit ?? 'warriors there'}`,
    extra > 0 &&
      `includes ${extra} extra${defenseless ? `, ${extra > 1 ? '1 ' : ''}because ${defenseless} is defenseless` : ''}`,
  ].filter(Boolean);
  return `${who} for ${count(capped + extra, 'hit')}${notes.length ? ` (${notes.join('; ')})` : ''}.`;
}

/** Turning items face down is part of an action that has a line of its own. */
function changeSentence({ seat, ids, damaged, exhausted }: Of<'itemsChanged'>, names: Names): string | null {
  const [who, what] = [names.seat(seat), count(ids.length, 'item')];
  if (damaged) return `${who} damaged ${what}.`;
  if (damaged === false)
    return `${who} repaired ${what}${exhausted === false ? ` and turned ${ids.length === 1 ? 'it' : 'them'} face up` : ''}.`;
  return exhausted === false ? `${who} turned ${what} face up.` : null;
}
function itemSentence(
  { item, from, to }: Of<'itemMoved'>,
  { seat, clearing, faction }: Names,
): string | null {
  // A character's starting items, which come with a line about the character.
  if (from.zone === 'box') return null;
  const what = ITEMS_IN_TEXT[item.item];
  const source: Record<ItemZone['zone'], string> = {
    supply: '',
    box: '',
    seat: from.zone === 'seat' ? ` from ${seat(from.seat)}` : '',
    ruin: from.zone === 'ruin' ? ` from the ruin in ${clearing(from.clearing)}` : '',
  };
  // Nobody but the Exile gets any, and only as a gift (Law 22.2).
  if (to.zone === 'seat' && from.zone === 'seat' && isHireling(faction(to.seat)))
    return `${seat(from.seat)} gave ${seat(to.seat)} ${what}.`;
  if (to.zone === 'seat') return `${seat(to.seat)} took ${what}${source[from.zone]}.`;
  const owner = from.zone === 'seat' ? `${seat(from.seat)} lost ${what}` : `${upper(what)} left the game`;
  return `${owner}.`;
}

/** `what` is given for several cards that went the same way. */
function cardSentence(
  { card: id, from, to }: Of<'cardMoved'>,
  names: Names,
  what = id === null ? 'a card' : names.card(id),
): string {
  const { seat } = names;
  const was = id === null || what === names.card(id) ? 'was' : 'were';
  switch (to.zone) {
    case 'hand':
      if (from.zone === 'hand') return `${seat(from.seat)} gave ${seat(to.seat)} ${what}.`;
      if (from.zone === 'discard') return `${seat(to.seat)} took ${what} from the discard pile.`;
      if (from.zone === 'pond') return `${seat(to.seat)} took ${what} from the Pond.`;
      if (from.zone === 'available') return `${seat(to.seat)} took ${what} from beside the map.`;
      if (from.zone === 'play')
        return from.seat === to.seat
          ? `${seat(to.seat)} returned ${what} to their hand.`
          : `${seat(to.seat)} took the crafted card ${what} from ${seat(from.seat)}.`;
      if (from.zone === 'pile' && from.seat === to.seat) return `${seat(to.seat)} took back ${what}.`;
      return `${seat(to.seat)} drew ${what}.${id === null || factionUi(names.faction(to.seat)).openHand ? '' : ' Only you see which.'}`;
    case 'play':
      return `${seat(to.seat)} put ${what} into play.`;
    case 'pile': {
      const into = factionUi(names.faction(to.seat)).intoPile?.[to.pile];
      if (into) {
        const { did, end } = into;
        // A bot has no hand, so its cards come from the deck, or from where it bought them.
        const { isBot, discards } = factionUi(names.faction(to.seat));
        const isOwn = isBot && to.pile !== discards && !('seat' in from && from.zone !== 'pile');
        const who = isOwn ? to.seat : 'seat' in from ? from.seat : null;
        return who !== null ? `${seat(who)} ${did} ${what}${end}.` : `${upper(what)} ${was} ${did}${end}.`;
      }
      const pile = pileName(to, names);
      const isGift = 'seat' in from && from.seat !== to.seat;
      const isSecret = factionUi(names.faction(to.seat)).secretPiles?.includes(to.pile);
      const note = id === null || !isSecret ? '' : ` Only ${isGift ? 'the two of you' : 'you'} see which.`;
      if (!('seat' in from)) return `${seat(to.seat)} drew ${what} for their ${pile}.${note}`;
      const whose = isGift ? `${seat(to.seat)}'s` : 'their';
      return `${seat(from.seat)} added ${what} to ${whose} ${pile}.${note}`;
    }
    case 'deck':
      return 'seat' in from
        ? from.zone === 'play'
          ? `${seat(from.seat)} shuffled ${what} into the deck.`
          : `${seat(from.seat)} returned ${what} to the deck.`
        : `${upper(what)} ${was} returned to the deck.`;
    case 'discard':
    case 'pond':
    case 'available': {
      const rest =
        to.zone === 'available' ? ', and anyone can take it' : to.zone === 'pond' ? ' to the Pond' : '';
      if (!('seat' in from)) return `${upper(what)} ${was} discarded${rest}.`;
      if (from.zone === 'pile' && factionUi(names.faction(from.seat)).onlyCard === from.pile)
        return `${seat(from.seat)} discarded their ${pileName(from, names)}, ${what}${rest}.`;
      const source = from.zone === 'pile' ? ` from their ${pileName(from, names)}` : '';
      return `${seat(from.seat)} discarded ${what}${source}${rest}.`;
    }
  }
}
const pileName = ({ seat, pile }: Extract<Zone, { zone: 'pile' }>, names: Names) =>
  factionUi(names.faction(seat)).piles[pile] ?? pile;
