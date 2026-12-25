import { HIRELINGS } from '../content/hirelings.ts';
import { getCard } from '../content/index.ts';
import { factionIn, type Option } from '../core/decisions.ts';
import type { Ctx, FrameHandler, Rules } from '../core/module.ts';
import { UNDRAFTED } from '../core/seats.ts';
import type { CardId, DraftCard, FactionId, Seat } from '../core/types.ts';
import { factionOf, seatOf } from './hooks.ts';
import { handOf } from './queries.ts';

/* The advanced setup (Law 19), once the map, landmarks and hirelings are there. */

/** Law 19.10. */
const KEPT = 3;

/** The data of a faction's `setup` frame. `beside` is what was dealt out with its card. */
export type FactionSetup = { seat: Seat; beside?: string[] };

export const advancedSetup: FrameHandler = {
  enter(c, f) {
    if (f.step === 'next') return setUpNext(c, f.data as number);
    if (f.step === 'hands') {
      c.goto('shuffle');
      for (const seat of c.s.seats.keys()) askWhatToKeep(c, seat);
      return;
    }
    c.pop();
    c.emit({ type: 'deckShuffled', order: c.shuffle(c.s.deck), keepsDiscard: true });
    // Players have made choices, so mark where the first turn begins.
    c.emit({ type: 'turnStarted', seat: c.s.turn.seat, number: c.s.turn.number });
  },
  answer(c, f, { seat }, o, param) {
    if (o.action === 'putBack') {
      for (const card of param as CardId[])
        c.emit({ type: 'cardMoved', card, from: { zone: 'hand', seat }, to: { zone: 'deck' } });
      return;
    }
    const card = c.s.draft?.find((x) => x.faction === o.id);
    if (!card) throw new Error(`${o.id} is not in the pool`);
    c.goto('next', (f.data as number) + 1);
    const { faction, beside } = card;
    c.emit({ type: 'factionDrafted', seat, faction, ...(beside && { beside }) });
    startSetup(c, { seat, ...(beside && { beside }) });
  },
};

/** Law 19.8.3: the last player first, and then the other way round the table. */
function setUpNext(c: Ctx, i: number) {
  const seat = c.s.seats.length - 1 - i;
  if (seat < 0) return c.goto('hands');
  if (seatOf(c, seat).faction !== UNDRAFTED) {
    c.goto('next', i + 1);
    return startSetup(c, { seat });
  }
  if (!c.s.draft) c.emit({ type: 'draftDealt', cards: dealDraft(c) });
  const pool = c.s.draft ?? [];
  const isLast = !c.s.seats.slice(0, seat).some((x) => x.faction === UNDRAFTED);
  c.ask({
    seat,
    kind: 'undrafted.choose',
    lawRef: '19.8.3',
    prompt: `Choose your faction. You set it up right away${isLast ? '' : ', before the next player chooses'}.`,
    options: pool
      .filter((x) => !x.isLocked)
      .map(
        ({ faction }): Option => ({
          id: faction,
          action: 'draft',
          label: `Play the ${factionIn(faction)}`,
        }),
      ),
    unavailable: pool.some((x) => x.isLocked)
      ? [
          {
            action: 'draft',
            reason: 'The card that lies sideways can only be chosen after a militant faction, with a sword.',
            lawRef: '19.8.2.2',
          },
        ]
      : [],
  });
}
function startSetup(c: Ctx, data: FactionSetup) {
  const frame = factionOf(c, data.seat).setup;
  if (frame) c.push(frame, 'start', data);
}

/** Those that can be dealt with these hirelings (Law 19.6.5). Two players have no insurgents (19.8.2.1). */
export function draftable(rules: Rules, from: FactionId[], players: number, hirelings: string[] = []) {
  const gone = HIRELINGS.filter((x) => hirelings.includes(x.id) || hirelings.includes(x.demoted.id));
  const left = from.filter((id) => !gone.some((x) => x.factions.includes(id)));
  const isMilitant = (id: FactionId) => rules.factions[id]?.isMilitant === true;
  return {
    militants: left.filter(isMilitant),
    insurgents: players > 2 ? left.filter((id) => !isMilitant(id)) : [],
  };
}

/** Law 19.8.2: a militant faction, and then one card for each player. */
function dealDraft(c: Ctx): DraftCard[] {
  const { factions, advanced } = c.s.setup;
  const hirelings = c.s.hirelings?.map((h) => h.id);
  const { militants, insurgents } = draftable(c.rules, advanced?.from ?? [], factions.length, hirelings);
  const [first, ...others] = c.shuffle(militants);
  const dealt = [...(first ? [first] : []), ...c.shuffle([...others, ...insurgents])];
  const drawn = dealt.slice(0, factions.length + 1);
  // One Vagabond alone is the first.
  const pool = drawn.map((id) => {
    const first = c.rules.factions[id]?.secondOf;
    return first && !drawn.includes(first) ? first : id;
  });
  const taken = new Set<string>();
  return pool.map((faction, i): DraftCard => {
    const { dealtBeside: beside, isMilitant } = c.rules.factions[faction] ?? {};
    // Both Vagabonds get theirs from the same cards (19.8.2.3).
    const cards = beside && c.shuffle(beside.of(c).filter((x) => !taken.has(x))).slice(0, beside.count);
    for (const card of cards ?? []) taken.add(card);
    return {
      faction,
      ...(cards && { beside: cards }),
      ...(i === pool.length - 1 && !isMilitant && { isLocked: true }),
    };
  });
}

/** Law 19.10. Everybody at the same time. */
function askWhatToKeep(c: Ctx, seat: Seat) {
  const hand = handOf(c, seat);
  const size = hand.length - KEPT;
  if (size <= 0) return;
  c.ask({
    seat,
    kind: 'hand.keep',
    lawRef: '19.10',
    prompt: `Put ${size} cards back into the deck, and keep the other ${KEPT}`,
    options: [
      {
        id: 'putBack',
        action: 'putBack',
        label: 'Put back',
        from: { at: 'hand', seat },
        to: { at: 'deck' },
        param: { type: 'subset', size, of: hand.map((id) => getCard(id).id) },
      },
    ],
    unavailable: [],
  });
}
