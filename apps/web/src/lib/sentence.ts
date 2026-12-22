import type { Hits, Item, ItemZone, Location, PublicEvent, Zone } from '@root/engine';
import { factionUi } from '../factions/index.ts';
import { count, join, type Names, warriors } from './names.ts';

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
      return 'The discard pile was shuffled into a new deck.';
    case 'handShown': {
      const what = e.cards === null ? '' : `: ${e.cards.length ? join(e.cards.map(card)) : 'no cards'}`;
      return `${seat(e.seat)} showed ${seat(e.to)} their hand${what}.`;
    }
    case 'piecesPlaced':
      return `${seat(e.seat)} placed ${names.pieces(e)} in ${clearing(e.at)}.`;
    case 'piecesMoved':
      return moveSentence(e, names);
    case 'piecesRemoved':
      return removalSentence(e, names);
    case 'pawnPlaced':
      return `${seat(e.seat)}'s pawn was placed in ${locationName(e.at, names)}.`;
    case 'warriorsBoxed':
      return e.count > 0
        ? `${seat(e.seat)} put ${warriors(e.count)} on their faction board.`
        : `${seat(e.seat)} lost ${warriors(-e.count)} from their faction board.`;
    case 'itemMoved':
      return itemSentence(e, names);
    case 'itemsChanged':
      return e.damaged ? `${seat(e.seat)} damaged ${count(e.ids.length, 'item')}.` : null;
    case 'ruinRemoved':
      return `The ruin in ${clearing(e.at)} is gone.`;
    case 'cardCrafted':
      return `${seat(e.seat)} crafted ${card(e.card)}.`;
    case 'abilityUsed':
      return e.card === null ? null : `${seat(e.seat)} used ${card(e.card)}.`;
    case 'battleStarted':
      return `${seat(e.attacker)} attacked ${seat(e.defender)} in ${clearing(e.at)}.`;
    case 'battleJoined':
      return `${seat(e.seat)}'s warriors fight for ${seat(e.attacker)}.`;
    case 'ambushPlayed':
      return e.foil
        ? `${seat(e.seat)} foiled the ambush with ${card(e.card)}.`
        : `${seat(e.seat)} ambushed with ${card(e.card)}.`;
    case 'ambushDeclined':
      return e.foil ? `${seat(e.seat)} did not foil the ambush.` : `${seat(e.seat)} played no ambush.`;
    case 'diceRolled': {
      const [high, low] = [Math.max(...e.dice), Math.min(...e.dice)];
      return [
        `Dice: ${high} and ${low}.`,
        hitSentence(`${seat(e.attacker)} attacks`, e.hits.attacker),
        hitSentence(`${seat(e.defender)} defends`, e.hits.defender),
      ].join(' ');
    }
    case 'hitsCounted':
      return `${seat(e.attacker)} deals ${count(e.hits.attacker, 'hit')}, ${seat(e.defender)} deals ${count(e.hits.defender, 'hit')}.`;
    case 'scored':
      return e.points < 0
        ? `${seat(e.seat)} lost ${count(-e.points, 'point')} to ${e.reason}.`
        : `${seat(e.seat)} scored ${count(e.points, 'point')} for ${e.reason}.`;
    case 'victoryChanged':
      return e.victory.type === 'coalition'
        ? `${seat(e.seat)} formed a coalition with ${seat(e.victory.with)}.`
        : `${seat(e.seat)} no longer scores points, and wins by dominance.`;
    case 'gameWon':
      return `${join(e.winners.map(seat))} won the game!`;
    case 'phaseStarted':
    case 'battleEnded':
    case 'startingClearing':
    case 'craftersActivated':
    case 'pileFilled':
    case 'ruinsFilled':
      return null;
    case 'faction':
      return factionUi(e.faction).sentence(e.event, { seat: seat(e.seat), card, clearing });
    default:
      return e satisfies never;
  }
}

/** One sentence for each player: "Ana lost 2 warriors and a sawmill in Fox 1." */
function removalSentence({ cause, pieces }: Of<'piecesRemoved'>, names: Names): string {
  const [verb, where] = cause === 'cost' ? ['spent', 'from'] : ['lost', 'in'];
  return [...Map.groupBy(pieces, (p) => p.seat)]
    .map(([seat, lost]) => {
      const byPlace = [...Map.groupBy(lost, (p) => p.at)].map(
        ([at, here]) => `${join(here.map((p) => names.pieces(p)))} ${where} ${names.clearing(at)}`,
      );
      return `${names.seat(seat)} ${verb} ${join(byPlace)}.`;
    })
    .join(' ');
}

const locationName = (l: Location, { clearing }: Names) =>
  l.at === 'clearing' ? clearing(l.clearing) : 'a forest';

function moveSentence({ actor, from, to, pieces: moved }: Of<'piecesMoved'>, names: Names): string {
  const { seat } = names;
  const what = moved.map((p) => {
    if (p.kind === 'pawn') return p.seat === actor ? 'their pawn' : `${seat(p.seat)}'s pawn`;
    return p.seat === actor ? warriors(p.count) : `${p.count} of ${seat(p.seat)}'s warriors`;
  });
  return `${seat(actor)} moved ${join(what)} from ${locationName(from, names)} to ${locationName(to, names)}.`;
}

/** Setup and drawing repeat one thing many times over, which is easier to read as one sentence. */
export function sentences(events: PublicEvent[], long: Names): { event: PublicEvent; text: string }[] {
  const names = { ...long, clearing: long.shortClearing };
  const lines: { event: PublicEvent; text: string }[] = [];
  for (let i = 0; i < events.length; i++) {
    const event = events[i] as PublicEvent;
    const run = [event];
    while (isRepeat(event, events[i + run.length])) run.push(events[i + run.length] as PublicEvent);
    const text = run.length > 1 ? repeated(run, names) : sentence(event, names, events[i - 1]);
    if (text) lines.push({ event, text });
    i += run.length - 1;
  }
  return lines;
}
const isDraw = (e: PublicEvent): e is Of<'cardMoved'> =>
  e.type === 'cardMoved' && e.from.zone === 'deck' && e.to.zone === 'hand';
function isRepeat(a: PublicEvent, b: PublicEvent | undefined): boolean {
  if (a.type === 'piecesPlaced' && b?.type === 'piecesPlaced') {
    return a.seat === b.seat && a.name === b.name && a.count === b.count;
  }
  if (!b || !isDraw(a) || !isDraw(b) || a.to.zone !== 'hand' || b.to.zone !== 'hand') return false;
  return a.to.seat === b.to.seat && (a.card === null) === (b.card === null);
}
function repeated(run: PublicEvent[], names: Names): string {
  const [first] = run;
  if (first?.type === 'piecesPlaced') {
    const at = run.flatMap((e) => (e.type === 'piecesPlaced' ? [e.at] : []));
    const places = [...Map.groupBy(at, (x) => x)].map(([id, { length: n }]) =>
      n > 1 ? `${names.clearing(id)} (${n} times)` : names.clearing(id),
    );
    const where = places.length > 4 ? `each of ${places.length} clearings` : join(places);
    return `${names.seat(first.seat)} placed ${names.pieces(first)} in ${where}.`;
  }
  const cards = run.filter(isDraw);
  const to = cards[0]?.to;
  const who = to?.zone === 'hand' ? names.seat(to.seat) : '';
  const known = cards.flatMap((e) => (e.card === null ? [] : [names.card(e.card)]));
  return known.length > 0
    ? `${who} drew ${join(known)}. Only you see which.`
    : `${who} drew ${cards.length} cards.`;
}

function hitSentence(who: string, { rolled, capped, extra }: Hits): string {
  const notes = [
    capped < rolled && `only ${capped} of the ${rolled} rolled, limited by warriors there`,
    extra > 0 && `includes ${extra} extra`,
  ].filter(Boolean);
  return `${who} for ${count(capped + extra, 'hit')}${notes.length ? ` (${notes.join('; ')})` : ''}.`;
}

const ITEM_NAMES: Record<Item, string> = {
  boot: 'boots',
  bag: 'a bag',
  crossbow: 'a crossbow',
  hammer: 'a hammer',
  sword: 'a sword',
  tea: 'tea',
  coins: 'coins',
  torch: 'a torch',
};
function itemSentence({ item, from, to }: Of<'itemMoved'>, { seat, clearing }: Names): string {
  const what = ITEM_NAMES[item.item];
  const source: Record<ItemZone['zone'], string> = {
    supply: '',
    box: '',
    seat: from.zone === 'seat' ? ` from ${seat(from.seat)}` : '',
    ruin: from.zone === 'ruin' ? ` from the ruin in ${clearing(from.clearing)}` : '',
  };
  if (to.zone === 'seat') return `${seat(to.seat)} took ${what}${source[from.zone]}.`;
  const owner = from.zone === 'seat' ? `${seat(from.seat)} lost ${what}` : `${upper(what)} was moved`;
  return `${owner}.`;
}

function cardSentence(e: Of<'cardMoved'>, names: Names): string {
  const { seat, card } = names;
  const what = e.card === null ? 'a card' : card(e.card);
  const { from, to } = e;
  switch (to.zone) {
    case 'hand':
      if (from.zone === 'hand') return `${seat(from.seat)} gave ${seat(to.seat)} ${what}.`;
      if (from.zone === 'discard') return `${seat(to.seat)} took ${what} from the discard pile.`;
      if (from.zone === 'available') return `${seat(to.seat)} took ${what} from beside the map.`;
      return e.card === null
        ? `${seat(to.seat)} drew a card.`
        : `${seat(to.seat)} drew ${what}. Only you see which.`;
    case 'play':
      return `${seat(to.seat)} put ${what} into play.`;
    case 'pile': {
      const pile = factionUi(names.faction(to.seat)).piles[to.pile] ?? to.pile;
      const whose = 'seat' in from && from.seat === to.seat ? `their ${pile}` : `${seat(to.seat)}'s ${pile}`;
      return 'seat' in from
        ? `${seat(from.seat)} added ${what} to ${whose}.`
        : `${upper(what)} was added to ${whose}.`;
    }
    case 'deck':
      return 'seat' in from
        ? `${seat(from.seat)} returned ${what} to the deck.`
        : `${upper(what)} was returned to the deck.`;
    case 'discard':
    case 'available': {
      const rest = to.zone === 'available' ? ', and anyone can take it' : '';
      return ownerOf(from) === null
        ? `${upper(what)} was discarded${rest}.`
        : `${seat(ownerOf(from) ?? 0)} discarded ${what}${rest}.`;
    }
  }
}
const ownerOf = (z: Zone) => ('seat' in z ? z.seat : null);

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
