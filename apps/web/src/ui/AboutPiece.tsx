import type { PlayerView } from '@root/engine';
import { useLayoutEffect, useRef } from 'react';
import { type About, aboutPiece } from '../lib/aboutPiece.ts';
import type { Thing } from '../lib/choose.ts';
import { lawName } from '../lib/law.ts';
import type { Names } from '../lib/names.ts';
import { besideThing } from './besideThing.ts';
import { PieceIcon } from './PieceIcon.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { usePointedAt } from './usePointedAt.ts';
import { WithPlaces } from './WithPlaces.tsx';

/** For whatever on the map can say what it is: a piece, as `thingOf` names it, or what else `aboutPiece` knows. */
export const about = (thing: Thing) => ({ 'data-about': thing });

/** Longer than for cards, because the mouse crosses many pieces on its way over the map. */
const DELAY = 400;

/** What the piece does that a mouse rests on, or that was tapped where a tap has no other use. */
export function AboutPiece({ view, names }: { view: PlayerView; names: Names }) {
  const from = usePointedAt('[data-about]', { delay: DELAY, taps: true });
  const thing = from?.isConnected ? from.getAttribute('data-about') : null;
  const said = thing ? aboutPiece(thing, view, names) : null;
  return from && said ? <Note {...{ from, said }} /> : null;
}

function Note({ from, said }: { from: Element; said: About }) {
  const { title, owner, text, law, piece, figure } = said;
  const box = useRef<HTMLDivElement>(null);
  // How large it is only shows once it is there.
  useLayoutEffect(() => {
    const note = box.current;
    if (!note) return;
    const screen = { width: window.innerWidth, height: window.innerHeight };
    const { left, top } = besideThing(from.getBoundingClientRect(), screen, note.getBoundingClientRect());
    note.style.left = `${left}px`;
    note.style.top = `${top}px`;
  });
  const cited = law && lawName(law);
  return (
    <div
      ref={box}
      role="tooltip"
      data-about-piece=""
      className="pointer-events-none fixed top-0 left-0 z-50 w-max max-w-[min(19rem,calc(100vw-1rem))] rounded-md border-2 border-ink bg-panel px-2.5 py-2 text-sm leading-snug text-ink shadow-lg"
    >
      <div className="flex items-center gap-2">
        {piece ? (
          <PieceIcon {...piece} className="size-8" />
        ) : (
          figure && <PlayerMark faction={figure} className="size-8" />
        )}
        <div>
          <p className="font-bold">
            <WithPlaces text={title} />
          </p>
          {owner && <p className="text-xs text-muted">{owner}</p>}
        </div>
      </div>
      {text && (
        <p className="mt-1">
          {text} {cited && <span className="whitespace-nowrap text-muted">({cited})</span>}
        </p>
      )}
    </div>
  );
}
