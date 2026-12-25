import type { CorvidEvent, FactionEvent, Plot } from '@root/engine';
import type { Explained, Words } from '../types.ts';

/** What each does: a few words for the board, and all of it. */
export const PLOT_WORDS: Record<Plot, Explained & { name: string; short: string }> = {
  bomb: {
    name: 'Bomb',
    short: 'When flipped, removes every enemy piece there and itself.',
    text: 'When it is flipped, it removes every enemy piece in its clearing, and then itself.',
    law: '13.7.1',
  },
  snare: {
    name: 'Snare',
    short: "While face up, enemies can't place pieces there or leave.",
    text: 'While it is face up, enemies can neither place pieces in its clearing nor move out of it.',
    law: '13.7.2',
  },
  extortion: {
    name: 'Extortion',
    short: 'When flipped, takes a card from each enemy there. While face up, draws 1 more.',
    text: 'When it is flipped, it takes a random card from each enemy with pieces in its clearing. While it is face up, it draws 1 more card every Evening.',
    law: '13.7.3',
  },
  raid: {
    name: 'Raid',
    short: 'When removed, places a warrior in each clearing next to it.',
    text: 'When it is removed, face up or down, it places a warrior in each clearing next to it. An enemy who guessed it right prevents that.',
    law: '13.7.4',
  },
};

/** "an extortion" */
export const aPlot = (plot: Plot): string => `${plot === 'extortion' ? 'an' : 'a'} ${plot}`;

export function sentence(event: FactionEvent, { seat, player, card, clearing }: Words): string | null {
  const e = event as CorvidEvent;
  switch (e.type) {
    case 'flipped':
      return `${seat} flipped ${aPlot(e.plot)} in ${clearing(e.at)}.`;
    case 'tricked':
      return `${seat} swapped the plots in ${clearing(e.at)} and ${clearing(e.with)}.`;
    case 'exposed': {
      const shown = e.card ? `, showing ${card(e.card)}` : '';
      return e.isRight
        ? `${player(e.by)} exposed the ${e.guess} in ${clearing(e.at)}${shown}.`
        : `${player(e.by)} guessed ${aPlot(e.guess)} in ${clearing(e.at)}, which was wrong.`;
    }
    case 'plotLost':
      return e.plot === 'raid' ? `The plot that left ${clearing(e.at)} was a raid.` : null;
    default:
      return null;
  }
}
