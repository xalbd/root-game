import type { PlayerView } from '@root/engine';
import { useEffect } from 'react';
import { cardArt } from '../lib/art.ts';
import { cardOfThing, type Thing } from '../lib/choose.ts';
import { listenForDrags, RETURN_MS, useHeld } from '../lib/drag.ts';
import { PieceIcon } from './PieceIcon.tsx';
import { PlayerMark } from './PlayerMark.tsx';

/** Whatever is being dragged, under the pointer. */
export function HeldThing({ view }: { view: PlayerView }) {
  useEffect(listenForDrags, []);
  const { held } = useHeld();
  if (!held) return null;
  const { at, returning, grab } = held;
  return (
    <div
      aria-hidden="true"
      data-held={returning ? undefined : grab.thing}
      className="pointer-events-none fixed top-0 left-0 z-50 motion-reduce:transition-none!"
      style={{
        transform: `translate(${at.x}px, ${at.y}px)`,
        transition: returning ? `transform ${RETURN_MS}ms ease-out` : undefined,
      }}
    >
      {/* A card hangs from the pointer, so that the place below it stays in sight. */}
      <div className={`drop-shadow-lg ${cardOfThing(grab.thing) ? 'translate-2.5' : '-translate-1/2'}`}>
        <Picture thing={grab.thing} view={view} />
      </div>
    </div>
  );
}

function Picture({ thing, view }: { thing: Thing; view: PlayerView }) {
  const card = cardOfThing(thing);
  if (card) return <img src={cardArt(card)} alt="" className="w-20 max-w-none rounded-md opacity-90" />;
  const [type, ...rest] = thing.split(':');
  const faction = view.seats.find((s) => s.seat === Number(rest.at(-1)))?.faction ?? '';
  const [kind, name = ''] = rest;
  return type === 'piece' && (kind === 'building' || kind === 'token') ? (
    <PieceIcon {...{ faction, kind, name }} className="size-10" />
  ) : (
    <PlayerMark faction={faction} className="size-11" />
  );
}
