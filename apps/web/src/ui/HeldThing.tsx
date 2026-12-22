import type { PlayerView } from '@root/engine';
import { useEffect } from 'react';
import { cardArt } from '../lib/art.ts';
import { describeOption } from '../lib/choiceText.ts';
import { cardOfThing, type Thing } from '../lib/choose.ts';
import { changeAmount, type Held, listenForDrags, RETURN_MS, useHeld } from '../lib/drag.ts';
import { droppedOn } from '../lib/drop.ts';
import type { Names } from '../lib/names.ts';
import { besidePoint } from './besidePoint.ts';
import { PieceIcon } from './PieceIcon.tsx';
import { PlayerMark } from './PlayerMark.tsx';

/** Whatever is being held, under the pointer, and what putting it down there would do. */
export function HeldThing({ view, names }: { view: PlayerView; names: Names }) {
  useEffect(listenForDrags, []);
  const { held } = useHeld();
  if (!held) return null;
  const { at, returning, grab, amount } = held;
  return (
    <>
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
        <div
          className={`relative w-fit drop-shadow-lg ${cardOfThing(grab.thing) ? 'translate-2.5' : '-translate-1/2'}`}
        >
          <Picture thing={grab.thing} view={view} />
          {amount && (
            <span className="absolute -right-2 -bottom-1 rounded-full bg-ink px-1.5 text-sm font-semibold text-panel">
              {amount.value}
            </span>
          )}
        </div>
      </div>
      {!returning && <Tag held={held} view={view} names={names} />}
      {!returning && held.byClick && <AmountControl held={held} />}
    </>
  );
}

function Tag({ held, view, names }: { held: Held; view: PlayerView; names: Names }) {
  const decision = view.decisions.find((d) => d.id === held.decisionId);
  if (!decision || held.over === null) return null;
  const ids = droppedOn(decision, held.grab, held.over);
  const meanings = decision.options
    .filter((o) => ids.includes(o.id))
    .map((o) => {
      if (o.param?.type !== 'count') return describeOption(o, names);
      const { min, max } = o.param;
      return describeOption(o, names, Math.min(max, Math.max(min, held.amount?.value ?? min)));
    });
  return (
    <div
      aria-hidden="true"
      data-tag=""
      className="pointer-events-none fixed z-50 grid w-max max-w-72 gap-0.5 rounded-md border-2 border-ink bg-panel px-2.5 py-1.5 text-sm font-medium shadow-lg"
      style={besidePoint(held.at, 30)}
    >
      {[...new Set(meanings)].map((text, i) => (
        <p key={text}>
          {i > 0 && <span className="text-muted">or </span>}
          {text}
        </p>
      ))}
    </div>
  );
}

/** Where they were picked up. The mouse wheel does the same. */
function AmountControl({ held: { amount, start } }: { held: Held }) {
  if (!amount) return null;
  const { value, min, max } = amount;
  return (
    <fieldset
      data-holding=""
      className="fixed z-40 flex -translate-x-1/2 items-center gap-1 rounded-md border-2 border-ink bg-panel p-0.5 text-sm shadow-lg"
      style={{ left: Math.max(80, start.x), top: start.y + 24 }}
    >
      <legend className="sr-only">How many you hold</legend>
      <button
        type="button"
        className="btn w-8 px-0"
        aria-label="Hold one fewer"
        disabled={value === min}
        onClick={() => changeAmount(-1)}
      >
        −
      </button>
      <output className="min-w-12 text-center font-semibold tabular-nums">
        {value} of {max}
      </output>
      <button
        type="button"
        className="btn w-8 px-0"
        aria-label="Hold one more"
        disabled={value === max}
        onClick={() => changeAmount(1)}
      >
        +
      </button>
    </fieldset>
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
