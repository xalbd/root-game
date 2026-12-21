import type { ErrorCode, ErrorReply } from '@root/protocol';

const TEXT: Record<ErrorCode, string> = {
  'bad-message': "The server didn't understand that. Reload the page and try again.",
  'bad-token': "That personal link doesn't work for this room. Check that you copied all of it.",
  'no-such-room': 'There is no room with this code. Check the link, or create a new room.',
  'room-full': 'This room already has four players. You can still watch.',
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
  'request-open': 'Somebody has already asked to undo.',
  'no-request': 'That request to undo is no longer open.',
  'nothing-to-undo': 'There is nothing to undo.',
  'game-over': 'The game is over.',
};

export function errorText({ error, detail }: ErrorReply): string {
  return (
    (error === 'refused' && detail && REFUSED[detail]) || TEXT[error] || 'Something went wrong. Try again.'
  );
}
