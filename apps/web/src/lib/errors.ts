import type { ErrorCode, ErrorReply, RejoinEnd } from '@root/protocol';

const TEXT: Record<ErrorCode, string> = {
  'bad-message': "The server didn't understand that. Reload the page and try again.",
  'bad-token':
    "That personal link doesn't work for this room. It may be incomplete, or out of date because its player has left or rejoined on another device.",
  'no-such-room': 'There is no room with this code. Check the link, or create a new room.',
  'room-full': 'Every seat in this room is taken. You can still watch.',
  'already-started': 'This game has already started. You can still watch.',
  'not-enough-players': 'You need at least two players to start.',
  'not-a-player': "You are watching this game, so you can't do that.",
  'not-started': "The game hasn't started yet.",
  'too-many-rooms': 'Too many rooms were created just now. Wait a minute and try again.',
  'too-many-requests': 'Too many attempts from your network just now. Wait a minute and try again.',
  refused: "That isn't possible right now. Look at the board and choose again.",
};

/** Reasons the engine gives with `refused`. */
const REFUSED: Record<string, string> = {
  stale: 'The game changed just before you chose. Look again, then choose.',
  'not-your-decision': 'The game has moved on, so that choice is no longer yours to make.',
  'faction-taken': 'Somebody else has just chosen that faction.',
  'corners-taken':
    'The map has four corners, so at most four of the factions can be ones that start in a corner.',
  'faction-clash': "That faction can't be in the same game as one that is already chosen.",
  'clockwork-alone':
    'Clockwork bots play without hirelings and without the advanced setup. Take one or the other out.',
  'no-such-trait': "That bot can't play like that.",
  'faction-missing': 'Everyone has to choose a faction before the game can start.',
  'no-such-faction': "That faction can't be played yet.",
  'factions-drafted': 'In this game the factions are drafted after the start, one player after another.',
  'no-such-draft': "Those factions can't be drafted together.",
  'draft-clash': "Two of the factions that can be drafted can't be in the same game.",
  'draft-too-few': 'More factions have to be up for the draft, one more than there are players.',
  'draft-no-militants': 'At least one militant faction has to be up for the draft.',
  'no-such-map': "That map can't be played yet.",
  'no-such-box': "That expansion can't be played yet.",
  'not-in-boxes': 'That comes with an expansion that this game is played without.',
  'no-such-deck': "That deck can't be played yet.",
  'request-open': 'Somebody has already asked to undo.',
  'no-request': 'That request to undo is no longer open.',
  'nothing-to-undo': 'There is nothing to undo.',
  'game-over': 'The game is over.',
  'not-over': 'This game is still going on.',
  'next-room-exists': 'Somebody else was faster. Everybody goes to their room.',
  'no-rejoin': 'That request to rejoin is no longer open.',
  'player-is-here': 'That player is connected, so nobody can rejoin as them right now.',
  'already-asked': 'You have already asked to rejoin.',
  'already-playing': 'You are already a player in this game.',
  'too-old': "That part of the game was played under older rules and can't be shown.",
  'too-many-rejoins': 'There are too many open requests to rejoin. Ask another player to answer them first.',
};

export function errorText({ error, detail }: ErrorReply): string {
  return (
    (error === 'refused' && detail && REFUSED[detail]) || TEXT[error] || 'Something went wrong. Try again.'
  );
}

export function rejoinEndText(name: string, why: RejoinEnd): string {
  switch (why) {
    case 'declined':
      return `Another player answered that you aren't ${name}. If you are, talk to them and ask again.`;
    case 'returned':
      return `${name} is back in the game, so your request to rejoin as ${name} was withdrawn.`;
    case 'expired':
      return `Nobody answered your request to rejoin as ${name} within 24 hours. You can ask again.`;
    case 'cancelled':
      return `You cancelled your request to rejoin as ${name}.`;
    case 'game-over':
      return `The game is over, so your request to rejoin as ${name} was withdrawn.`;
  }
}

/** For someone who comes back later, when the server no longer knows what happened. */
export const REJOIN_GONE =
  'Your request to rejoin is no longer open. It was refused or withdrawn, or nobody answered in time. You can ask again.';
