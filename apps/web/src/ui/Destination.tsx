import type { Option, PlayerView } from '@root/engine';
import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import { isPlace } from '../lib/aim.ts';
import { meaningsOf } from '../lib/choiceText.ts';
import { clearingOfThing } from '../lib/choose.ts';
import { useHeld } from '../lib/drag.ts';
import { droppedOn } from '../lib/drop.ts';
import { type Names, upper } from '../lib/names.ts';
import { askedAs } from '../lib/prompt.ts';
import { ruleAfter } from '../lib/ruleChange.ts';
import { besidePlace } from './besidePlace.ts';
import { CrownIcon } from './icons.tsx';
import { OptionFacts } from './OptionFacts.tsx';
import { WithPlaces } from './WithPlaces.tsx';

/** Beside the place where an army would go: how many of them, and what that does. It works like a slider. */
export function Destination({ view, names }: { view: PlayerView; names: Names }) {
  const aim = useHeld((s) => s.held?.aim ?? null);
  const grab = useHeld((s) => s.held?.grab);
  const amount = useHeld((s) => s.held?.amount ?? null);
  const decisionId = useHeld((s) => s.held?.decisionId);
  const decision = view.decisions.find((d) => d.id === decisionId);
  const box = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' });
  // Its size stays the same for every number, so it only has to find its place once.
  useLayoutEffect(() => {
    if (!aim) return;
    const settle = () => {
      if (!box.current) return;
      const { width, height } = box.current.getBoundingClientRect();
      const place = placeOf(aim);
      const map = document.querySelector('[data-map]')?.getBoundingClientRect();
      if (place && map)
        setStyle(besidePlace({ width, height }, place, { map, screen: screenBox() }, keptFor(aim)));
    };
    settle();
    // An enlarged map can be moved while the numbers wait.
    document.addEventListener('scroll', settle, true);
    addEventListener('resize', settle);
    return () => {
      document.removeEventListener('scroll', settle, true);
      removeEventListener('resize', settle);
    };
  }, [aim]);
  if (!decision || !grab || aim === null) return null;

  const ids = droppedOn(decision, grab, aim);
  const options = decision.options.filter((o) => ids.includes(o.id));
  const only = options.length === 1 ? options[0] : undefined;
  const numbers = amount
    ? Array.from({ length: amount.max - amount.min + 1 }, (_, i) => amount.min + i)
    : [1];
  const value = amount?.value ?? 1;
  const isChosen = !amount || amount.isChosen;
  const rules = numbers.map((n) => (only ? ruleAfter(only, n, decision.seat, names) : null));
  const rule = isChosen ? rules[numbers.indexOf(value)] : undefined;
  // Then the numbers are those of the others.
  // A plain move and a Dash can lead to the same place.
  const [subject] = options.map((o) => o.subject);
  const isLed =
    subject?.type === 'piece' &&
    options.every((o) => o.subject?.type === 'piece' && o.subject.name === subject.name);
  const led = isLed ? names.pieces({ ...subject, count: 1 }) : null;
  const goesWith = (n: number) => amount && (led ? withLeader(led, n, amount.max) : howMany(n, amount.max));
  const asks = led ? 'How many go along?' : 'How many go?';
  const goes = isChosen ? goesWith(value) : asks;
  const crowned = only && firstToRule(only, clearingOfThing(aim), decision.seat);
  const faction = askedAs(decision, names);
  const meanings = (n?: number) =>
    !amount || options.length > 1 ? meaningsOf(options, names, faction, n) : [];
  const meant = meanings(isChosen ? value : undefined);
  const allMeant = amount ? [undefined, ...numbers].map(meanings) : [meant];
  return (
    <>
      <output className="sr-only">{[goes, rule].filter(Boolean).join('. ')}</output>
      <div
        ref={box}
        aria-hidden="true"
        data-destination=""
        data-drop={aim}
        className="fixed z-50 grid w-max max-w-96 cursor-pointer gap-1 rounded-lg border-2 border-ink bg-parchment p-1.5 text-center text-sm shadow-lg select-none"
        style={style}
      >
        {amount && (
          <div
            // The crown has room of its own in every line.
            className={`mx-auto grid w-fit ${crowned ? 'gap-y-2 pt-2' : ''} ${numbers.length > 10 ? 'grid-cols-6' : numbers.length > 6 ? 'grid-cols-6 lg:grid-flow-col lg:grid-cols-none' : 'grid-flow-col'}`}
          >
            {numbers.map((n) => (
              <span
                key={n}
                data-amount={n}
                data-on={(isChosen && n <= value && (n > 0 || value === 0)) || undefined}
                className="amount-cell"
              >
                {n === crowned && <CrownIcon className="amount-crown" />}
                <span>{n}</span>
              </span>
            ))}
          </div>
        )}
        <div className="grid max-w-48 gap-0.5 justify-self-center font-medium text-balance">
          {/* Every line keeps the room that it needs for any number, so that no number moves away from the pointer. */}
          {goes && (
            <p className="grid font-semibold">
              <span className="col-start-1 row-start-1">{goes}</span>
              {amount &&
                [asks, ...numbers.map(goesWith)].map((text) => (
                  <span
                    key={text}
                    data-room={text}
                    className="invisible col-start-1 row-start-1 before:content-[attr(data-room)]"
                  />
                ))}
            </p>
          )}
          {meant.length > 0 && (
            <div className="grid">
              {[...new Map([meant, ...allMeant].map((texts) => [texts.join(), texts])).values()].map(
                (texts) => (
                  <div
                    key={texts.join()}
                    className={`col-start-1 row-start-1 grid gap-0.5 ${texts.join() === meant.join() ? '' : 'invisible'}`}
                  >
                    {texts.map((text, i) => (
                      <p key={text}>
                        {i > 0 && <span className="text-muted">or </span>}
                        <WithPlaces text={text} />
                      </p>
                    ))}
                  </div>
                ),
              )}
            </div>
          )}
          {rules.some(Boolean) && (
            <div className="grid font-normal">
              {[...new Set(rules)].map((text) => (
                <p key={text} className={`col-start-1 row-start-1 ${text === rule ? '' : 'invisible'}`}>
                  {text && <WithPlaces text={text} />}
                </p>
              ))}
            </div>
          )}
          <OptionFacts {...{ options, names }} />
        </div>
      </div>
    </>
  );
}

const howMany = (n: number, all: number) =>
  n === all
    ? `All ${all} go`
    : `${n} ${n === 1 ? 'goes' : 'go'}, ${all - n} ${all - n === 1 ? 'stays' : 'stay'}`;

const withLeader = (leader: string, n: number, all: number) =>
  n === 0 ? upper(`${leader} goes alone`) : upper(`${leader} and ${n === all && n > 1 ? `all ${n}` : n} go`);

/** From how many on they rule the place they go to, if that is new. */
const firstToRule = ({ rule = [] }: Option, clearing: string | null, you: number) =>
  rule.find((r) => r.at === clearing && r.ruler === you)?.from;

const screenBox = () => ({ left: 0, top: 0, right: innerWidth, bottom: innerHeight });

/** The clearing with its label, or the letter of a forest. */
export function placeOf(spot: string): DOMRect | undefined {
  const place = document.querySelector(`[data-map] [data-drop="${spot}"]:not([data-arrow])`);
  const letter = place?.matches('[role=button]') ? place : place?.querySelector('[role=button]');
  return (letter ?? place)?.getBoundingClientRect();
}

/** Where they come from, and everywhere else they could go. */
function keptFor(aim: string) {
  const { held } = useHeld.getState();
  if (!held) return [];
  const others = [...held.spots].filter((spot) => isPlace(spot) && spot !== aim);
  const places = [held.grab.from, ...others].flatMap((spot) => (spot && placeOf(spot)) || []);
  const arrows = [...document.querySelectorAll<SVGElement>('[data-arrow]')];
  return [
    ...places.map((box) => ({ box, weight: 4 })),
    // On its own arrow, a number would lie right under the pointer.
    ...arrows.map((arrow) => ({
      box: arrow.getBoundingClientRect(),
      weight: arrow.dataset.drop === aim ? 20 : 1,
    })),
  ];
}
