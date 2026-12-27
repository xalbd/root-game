import type { Decision, Item, PlayerView } from '@root/engine';
import { useEffect } from 'react';
import { aimsAt, isFromMap } from '../lib/aim.ts';
import { cardArt } from '../lib/art.ts';
import { meaningsOf } from '../lib/choiceText.ts';
import { cardOfThing, clearingOfThing, isChampion, type Thing } from '../lib/choose.ts';
import { type Held, listenForDrags, RETURN_MS, useHeld } from '../lib/drag.ts';
import { droppedOn } from '../lib/drop.ts';
import type { Names } from '../lib/names.ts';
import { askedAs } from '../lib/prompt.ts';
import { ruleAfter } from '../lib/ruleChange.ts';
import { factionAt } from '../lib/seats.ts';
import { whyNotThere } from '../lib/whyNot.ts';
import { besidePoint } from './besidePoint.ts';
import { Destination } from './Destination.tsx';
import { ItemIcon } from './icons.tsx';
import { OptionFacts } from './OptionFacts.tsx';
import { PieceIcon } from './PieceIcon.tsx';
import { PutDown } from './PutDown.tsx';
import { WhyNot } from './WhyNot.tsx';
import { WithPlaces } from './WithPlaces.tsx';
import { WoodenIcon } from './Wooden.tsx';

/** Whatever is being held, under the pointer, and what putting it down there would do. */
export function HeldThing({ view, names }: { view: PlayerView; names: Names }) {
  useEffect(listenForDrags, []);
  const { held } = useHeld();
  if (!held) return null;
  const putDown = held.isDown && !held.returning && (
    <PutDown held={held} faction={factionAt(view, Number(held.grab.thing.split(':').at(-1)))} />
  );
  if (held.implied)
    return (
      <>
        {putDown}
        <Destination view={view} names={names} />
      </>
    );
  const { at, returning, grab, amount } = held;
  // A card that was clicked would cover its own text.
  const isAtHome =
    held.byClick &&
    cardOfThing(grab.thing) !== null &&
    document.elementFromPoint?.(at.x, at.y)?.closest('[data-grab]')?.getAttribute('data-grab') === grab.thing;
  // An army that was clicked stays on the map, where arrows say where it can go.
  const staysThere = held.byClick && isFromMap(held) && !held.isDown;
  return (
    <>
      <div
        // The pointer then has the look of this. A style for everything on the page takes long to apply.
        ref={(it) => {
          if (it && held.pointer !== null && !returning) capture(it, held.pointer);
        }}
        aria-hidden="true"
        data-held={returning ? undefined : grab.thing}
        className="pointer-events-none fixed top-0 left-0 z-50 cursor-grabbing will-change-transform motion-reduce:transition-none!"
        style={{
          transform: `translate(${at.x}px, ${at.y}px)`,
          transition: returning ? `transform ${RETURN_MS}ms ease-out` : undefined,
        }}
      >
        {/* A card hangs from the pointer, so that the place below it stays in sight. */}
        {!staysThere && !putDown && (
          <div
            className={`relative w-fit drop-shadow-lg ${isAtHome ? 'opacity-0' : ''} ${cardOfThing(grab.thing) ? 'translate-2.5' : '-translate-1/2'}`}
          >
            <Picture thing={grab.thing} view={view} />
            {amount && (
              <span className="absolute -right-2 -bottom-1 rounded-full bg-ink px-1.5 text-sm font-semibold text-panel">
                {/* Then the number is that of the others who go along. */}
                {isChampion(grab.thing) && '+'}
                {amount.value}
              </span>
            )}
          </div>
        )}
      </div>
      {!returning && !(held.over && aimsAt(held, held.over)) && held.aim === null && (
        <Tag held={held} view={view} names={names} />
      )}
      {putDown}
      {!returning && <Destination view={view} names={names} />}
    </>
  );
}

function capture(it: Element, pointer: number) {
  if (it.hasPointerCapture?.(pointer)) return;
  try {
    it.setPointerCapture?.(pointer);
  } catch {
    // It was let go in the meantime.
  }
}

function Tag({ held, view, names }: { held: Held; view: PlayerView; names: Names }) {
  const decision = view.decisions.find((d) => d.id === held.decisionId);
  if (!decision) return null;
  if (held.over === null) return <NotThere held={held} decision={decision} />;
  const ids = droppedOn(decision, held.grab, held.over);
  const options = decision.options.filter((o) => ids.includes(o.id));
  const only = options.length === 1 ? options[0] : undefined;
  const rule = only && ruleAfter(only, held.amount?.value ?? 1, decision.seat, names);
  const meanings = meaningsOf(options, names, askedAs(decision, names), held.amount?.value);
  return (
    <div
      aria-hidden="true"
      data-tag=""
      className="pointer-events-none fixed z-50 grid w-max max-w-72 gap-0.5 rounded-md border-2 border-ink bg-panel px-2.5 py-1.5 text-sm font-medium shadow-lg"
      style={besidePoint(held.at, 30)}
    >
      {meanings.map((text, i) => (
        <p key={text}>
          {i > 0 && <span className="text-muted">or </span>}
          <WithPlaces text={text} />
        </p>
      ))}
      {rule && (
        <p className="font-normal">
          <WithPlaces text={rule} />
        </p>
      )}
      <OptionFacts {...{ options, names }} />
    </div>
  );
}

/** Why the clearing under the pointer won't do. */
function NotThere({ held, decision }: { held: Held; decision: Decision }) {
  const place = document.elementFromPoint?.(held.at.x, held.at.y)?.closest('[data-drop^="clearing:"]');
  const clearing = clearingOfThing(place?.getAttribute('data-drop')?.split('/')[0] ?? '');
  const why = clearing && whyNotThere(decision, held.grab.thing, held.grab.from, clearing);
  return why ? <WhyNot why={why} at={held.at} gap={30} /> : null;
}

function Picture({ thing, view }: { thing: Thing; view: PlayerView }) {
  const card = cardOfThing(thing);
  if (card) return <img src={cardArt(card)} alt="" className="w-20 max-w-none rounded-md opacity-90" />;
  const [type, ...rest] = thing.split(':');
  const faction = factionAt(view, Number(rest.at(-1)));
  const [kind, name = ''] = rest;
  if (type === 'item') return <ItemIcon item={name as Item} className="size-10" />;
  return type === 'piece' && (kind === 'building' || kind === 'token') ? (
    <PieceIcon {...{ faction, kind, name }} className="size-10" />
  ) : (
    <WoodenIcon
      faction={faction}
      name={type === 'piece' ? name : undefined}
      className={type === 'piece' ? 'size-14' : 'size-11'}
    />
  );
}
