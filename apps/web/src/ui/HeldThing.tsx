import type { Decision, Item, Option, PlayerView } from '@root/engine';
import { useEffect } from 'react';
import { cardArt } from '../lib/art.ts';
import { meaningsOf } from '../lib/choiceText.ts';
import { cardOfThing, clearingOfThing, type Thing, thingOf } from '../lib/choose.ts';
import { changeAmount, type Held, listenForDrags, RETURN_MS, useHeld } from '../lib/drag.ts';
import { droppedOn } from '../lib/drop.ts';
import { rangeOf, rangeText } from '../lib/forecast.ts';
import { count, join, type Names } from '../lib/names.ts';
import { ruleAfter } from '../lib/ruleChange.ts';
import { whyNotThere } from '../lib/whyNot.ts';
import { besidePoint } from './besidePoint.ts';
import { ItemIcon } from './icons.tsx';
import { PieceIcon } from './PieceIcon.tsx';
import { WhyNot } from './WhyNot.tsx';
import { WithPlaces } from './WithPlaces.tsx';
import { WoodenIcon } from './Wooden.tsx';

/** Whatever is being held, under the pointer, and what putting it down there would do. */
export function HeldThing({ view, names }: { view: PlayerView; names: Names }) {
  useEffect(listenForDrags, []);
  const { held } = useHeld();
  if (!held) return null;
  const { at, returning, grab, amount } = held;
  // A card that was clicked would cover its own text.
  const isAtHome =
    held.byClick &&
    cardOfThing(grab.thing) !== null &&
    document.elementFromPoint?.(at.x, at.y)?.closest('[data-grab]')?.getAttribute('data-grab') === grab.thing;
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
        <div
          className={`relative w-fit drop-shadow-lg ${isAtHome ? 'opacity-0' : ''} ${cardOfThing(grab.thing) ? 'translate-2.5' : '-translate-1/2'}`}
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
  const meanings = meaningsOf(options, names, names.faction(decision.seat), held.amount?.value);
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
      {only?.obstacle && (
        <p className="font-normal">
          <WithPlaces text={only.obstacle} />
        </p>
      )}
      {only && <CostsAndPoints option={only} names={names} />}
      {only?.battle && (
        <p className="font-normal">
          You deal {rangeText(rangeOf(only.battle, 'attacker'))}, they deal{' '}
          {rangeText(rangeOf(only.battle, 'defender'))}.
        </p>
      )}
      {rule && (
        <p className="font-normal">
          <WithPlaces text={rule} />
        </p>
      )}
      {options.length > 0 &&
        options[0]?.consequences
          ?.filter((text) => options.every((o) => o.consequences?.includes(text)))
          .map((text) => (
            <p key={text} className="font-normal">
              <WithPlaces text={text} />
            </p>
          ))}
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

/** "2 wood from Fox 1 and Rabbit 9", and what it scores. */
function CostsAndPoints({ option: { costs = [], points }, names }: { option: Option; names: Names }) {
  const kinds = [...Map.groupBy(costs, (c) => thingOf(c.subject)).values()];
  if (costs.length === 0 && !points) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 font-normal">
      {kinds.map((group) => {
        const [{ subject } = {}] = group;
        if (subject?.type !== 'piece') return null;
        const count = group.reduce((n, c) => n + c.count, 0);
        const places = group.flatMap((c) =>
          c.from.at === 'clearing' ? [names.shortClearing(c.from.clearing)] : [],
        );
        return (
          <span key={subject.name}>
            Costs {names.pieces({ ...subject, count })} from <WithPlaces text={join(places)} />
          </span>
        );
      })}
      {points ? <strong className="font-semibold">+{count(points, 'point')}</strong> : null}
    </p>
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
  if (type === 'item') return <ItemIcon item={name as Item} className="size-10" />;
  return type === 'piece' && (kind === 'building' || kind === 'token') ? (
    <PieceIcon {...{ faction, kind, name }} className="size-10" />
  ) : (
    <WoodenIcon faction={faction} className="size-11" />
  );
}
