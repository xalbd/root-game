import type { PublicLogEntry } from '@root/protocol';
import { undoneVersions } from './log.ts';
import { ask, useRoom } from './store.ts';

/*
 * Looking at the table as it was. The server sends each position as this viewer could see it then. Nobody else is told,
 * and nothing can be chosen until they are back.
 */

/** The game without what was taken back, nor the taking back. */
export function playedLog(log: PublicLogEntry[]): PublicLogEntry[] {
  const undone = undoneVersions(log);
  return log.filter((e) => e.type !== 'undo' && !(e.type === 'step' && undone.has(e.version)));
}

/** The versions one can look at, oldest first. The last is how things stand now. */
export const positionsIn = (played: PublicLogEntry[]): number[] =>
  played.flatMap((e) => (e.type === 'start' || e.type === 'step' ? [e.version] : []));

export const lookBack = (version: number, playing = false) => {
  useRoom.setState({ lookingAt: version, playing });
  askForPosition();
};
export const setPlaying = (playing: boolean) => useRoom.setState({ playing });
export const backToNow = () =>
  useRoom.setState({ lookingAt: null, askedFor: null, past: null, playing: false });

/** One at a time, so that pulling the slider doesn't flood the server. Called again after every answer. */
export function askForPosition() {
  const { lookingAt, askedFor, asking, status } = useRoom.getState();
  if (lookingAt === null || asking || askedFor === lookingAt || status !== 'live') return;
  if (ask({ type: 'lookBack', version: lookingAt })) useRoom.setState({ asking: true, askedFor: lookingAt });
}
