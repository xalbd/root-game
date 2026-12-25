import type { FactionUi } from '../types.ts';
import { UndraftedBoard } from './Board.tsx';

const ID = 'undrafted';

/** A player who hasn't chosen a faction yet (Law 19.8.3). */
export const undrafted: FactionUi = {
  id: ID,
  name: 'No faction yet',
  color: 'grey',
  figure: {
    // A question mark.
    path: 'M-.62-.42C-.62-.8-.34-1 .02-1 .4-1 .66-.77 .66-.44 .66-.16 .5-.02 .34 .1 .2 .2 .17 .26 .17 .42H-.17C-.17 .1-.08 0 .1-.14 .24-.24 .3-.31 .3-.44 .3-.6 .18-.69 .01-.69-.17-.69-.28-.58-.28-.42ZM-.21 .58H.21V1H-.21Z',
  },
  pieces: {},
  deciding: { 'undrafted.choose': 'choosing their faction' },
  actions: { draft: 'Choose a faction' },
  piles: {},
  sentence: () => null,
  setup: {
    'undrafted.choose': ({ seats }) =>
      `${
        seats.filter((s) => s.faction === ID).length > 1
          ? 'Whatever you leave can be taken by the players after you.'
          : 'You choose last, from what the others left.'
      } Point at a card to read it.`,
  },
  Board: UndraftedBoard,
  onBoard: ['draft'],
};
