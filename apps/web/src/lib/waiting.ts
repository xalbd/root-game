import type { Decision, PlayerView } from '@root/engine';
import type { RoomState } from '@root/protocol';
import { decidingWords, factionUi } from '../factions/index.ts';
import { join, type Names } from './names.ts';
import { promptOf } from './prompt.ts';

/**
 * Decisions that any faction can face. Each faction brings words for its own. The kind of a decision is public, and
 * the words depend on nothing else, so they can't give anything away.
 */
const DECIDING: Record<string, string> = {
  'turn.action': 'choosing an action',
  'battle.ambush': 'deciding whether to ambush',
  'battle.foil': 'deciding whether to foil the ambush',
  'battle.effect': 'choosing battle effects',
  'battle.hits': 'choosing what takes the hits',
  'battle.flee': 'choosing which forest a warrior goes to',
  'battle.banish': 'choosing where warriors are banished to',
  'hand.discard': 'discarding cards',
  'ruin.search': 'choosing an item from a ruin',
  'hand.keep': 'choosing which cards to keep',
  'triggers.order': 'choosing what is resolved first',
  'triggers.side': 'choosing what is resolved first',
  'turn.effect': 'deciding whether to use an effect',
  'better-burrow-bank': 'choosing who draws a card',
  'swap-meet': 'choosing a card to give back',
  informants: 'drawing cards or taking an ambush',
  'eyrie-emigre': 'moving and battling at the end of Birdsong',
  'league-of-adventurous-mice': 'moving or battling',
  'propaganda-bureau': 'choosing a card to spend',
  leap: 'moving to a clearing of the same suit',
  'fox-squires': 'moving or battling',
  'rabbit-squires': 'moving or battling',
  'mouse-squires': 'moving or battling',
  'supply-train': 'deciding whether to move again',
  'raiding-party': 'deciding whether to battle where they arrived',
  'standard-bearer': 'deciding whether to battle again',
  'keep-or-spend': 'choosing whether to keep a card in play',
  'shadow-council': 'choosing a battle for somebody',
  apprentice: 'choosing a card to craft for free',
  'feather-rufflers': 'choosing where to place two warriors',
  'spy-network': 'trading a card for a crafted one',
  'silver-tongue': 'choosing a card to spend',
  'brazen-demagogue': 'taking a dominance card',
  'landmark.place': 'placing a landmark',
  'landmark.mousehold': 'deciding whether warriors go to Mousehold',
  'landmark.rabbittown': 'choosing whom to battle in Rabbittown',
  'hirelings.take': 'hiring somebody',
  'hirelings.give': 'choosing who gets a hireling next',
  'hirelings.place': 'placing hirelings',
  'hirelings.move': 'moving a hireling',
  'hirelings.battle': 'battling with a hireling',
  'physicians.card': 'deciding whether to save warriors',
  'physicians.place': 'choosing where warriors come back',
  'band.draw': 'choosing who follows the Popular Band',
  'spies.act': 'choosing what the Corvid Spies do',
  'vaults.act': 'choosing what the Vault Keepers do',
  'bearers.burn': 'choosing what the Flame Bearers remove',
  'smugglers.act': 'moving or battling',
  'prophets.preach': 'choosing whom the Prophets force',
  'uprising.act': 'choosing what the Spring Uprising does',
  'farmers.act': 'choosing what the farmers do',
  'advocates.suit': 'choosing where the Sunny Advocates speak',
  'advocates.replace': 'choosing whose warrior to replace',
  'roamers.craft': 'crafting with lilypads',
  'roamers.act': 'choosing what the River Roamers do',
  'expedition.place': 'choosing where a foothold goes',
  'expedition.remove': 'choosing which foothold goes',
  'expedition.act': 'choosing what the Sunward Expedition does',
  'bandits.place': 'choosing a path for a bandit',
  'bandits.remove': 'choosing which bandit moves',
  'bandits.rob': 'choosing what the bandits take',
  'exile.place': 'choosing a forest for the Exile',
  'exile.act': 'choosing what the Exile does',
  'artisans.keep': 'deciding whether to keep a card revealed',
  'battle.toll': 'spending a card to battle',
  'card.draw': 'drawing from the deck or the Pond',
  'frogs.settlers': 'choosing a move for the Diaspora',
  'frogs.agitators': 'choosing a battle for the Diaspora',
  'frogs.militias': 'choosing where an enclave is Militant',
  'frogs.assimilationists': 'choosing an enclave to remove',
  'frogs.advocates': 'choosing which enclaves score',
  'frogs.fox-laborers': 'crafting in fox clearings',
  'frogs.rabbit-laborers': 'crafting in rabbit clearings',
  'frogs.mouse-laborers': 'crafting in mouse clearings',
};
export const deciding = (kind: string) => DECIDING[kind] ?? decidingWords(kind) ?? 'making a decision';

export interface Headline {
  tone: 'you' | 'other' | 'over';
  title: string;
  detail: string;
  lawRef: string | null;
  /** For the browser tab. */
  tab: string;
}

/** `settingUp` is true until the first turn begins. */
export function headline(
  view: PlayerView,
  status: RoomState['status'],
  names: Names,
  settingUp: boolean,
  goesOn = false,
): Headline {
  if (view.winners.length > 0 || status === 'finished') {
    const who = join(view.winners.map(names.seat));
    const title =
      view.you !== null && view.winners.includes(view.you) ? 'You win!' : `${who || 'Nobody'} won`;
    return { tone: 'over', title, detail: 'The game is over.', lawRef: null, tab: title };
  }
  const myTurn = view.turn.seat === view.you;
  const mine = view.decisions[0];
  if (mine && goesOn) {
    const title = myTurn ? 'Your turn' : `${names.seat(view.turn.seat)}'s turn`;
    const tone = myTurn ? 'you' : 'other';
    return { tone, title, detail: whyItGoesOn(mine), lawRef: mine.lawRef, tab: title };
  }
  if (mine) {
    const isTurn = myTurn && !mine.kind.startsWith('battle.');
    const title = settingUp ? 'Set up your side' : isTurn ? 'Your turn' : 'Your decision';
    return { tone: 'you', title, detail: promptOf(mine, names), lawRef: mine.lawRef, tab: `▶ ${title}` };
  }
  const [first, another] = view.waitingOn;
  const seat = view.seats.find((s) => s.seat === first?.seat);
  const next = first && seat && !another && factionUi(seat.faction).next?.(first.kind, seat.summary);
  const waiting = view.waitingOn.map((w) => `${names.seat(w.seat)}: ${deciding(w.kind)}`);
  return {
    tone: 'other',
    title: settingUp ? 'Setting up' : myTurn ? 'Your turn, on hold' : `${names.seat(view.turn.seat)}'s turn`,
    detail: next ? `Next: ${next}` : `Waiting on ${waiting.join('; ')}`,
    lawRef: view.waitingOn[0]?.lawRef ?? null,
    tab: `Waiting on ${join(view.waitingOn.map((w) => names.seat(w.seat)))}`,
  };
}

/** The question says why there is nothing to choose, and then that it is asked for secrecy, which is no reason here. */
export function whyItGoesOn({ unavailable }: Decision): string {
  const [why = 'There is nothing to choose.'] = unavailable[0]?.reason.match(/^[^.]+\./) ?? [];
  return `${why} The game goes on.`;
}

/** Who still plays before you do. Empty for a spectator, and on your own turn. */
export function untilYourTurn(view: PlayerView, names: Names): string {
  const { you, turn, seats } = view;
  if (you === null || turn.seat === you || view.winners.length > 0) return '';
  const count = (you - turn.seat + seats.length) % seats.length;
  const before = Array.from({ length: count }, (_, i) => names.seat((turn.seat + i) % seats.length));
  return ` Your turn comes after ${join(before)}.`;
}
