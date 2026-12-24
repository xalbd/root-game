import { getCard, type PlayerView } from '@root/engine';
import { cardArt } from '../lib/art.ts';
import { cardsInText } from '../lib/cardsInText.ts';
import type { LogGroup, LogLine } from '../lib/log.ts';
import { signed } from '../lib/names.ts';
import { cardText } from './CardFace.tsx';
import { reads } from './CardZoom.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { WithCards } from './WithCards.tsx';

/** The cards themselves lie right below. */
const HAND = /(showed you their hand): .*$/;

/** What somebody did last, in large print for whoever is waiting. The map shows where. */
export function JustNow({ group, view }: { group: LogGroup; view: PlayerView }) {
  const faction = view.seats.find((s) => s.seat === group.seat)?.faction;
  const isToYou = (l: LogLine) => view.you !== null && !!l.touched?.includes(view.you);
  const all = group.lines.filter((l) => !l.undone);
  const [first] = all;
  if (!first) return null;
  const points = all.reduce((n, l) => n + (l.points ?? 0), 0);
  // Points are in the heading.
  const began: LogLine[] = group.began ? [{ text: group.began, undone: false }] : [];
  const rest = [...began.map(() => first), ...all.filter((l) => l !== first)].filter((l) => !l.points);
  // What it did to you comes first, and what it cost last.
  const order = (l: LogLine) => (isToYou(l) ? 0 : l.isAside ? 2 : 1);
  const lines = [began[0] ?? first, ...rest.toSorted((a, b) => order(a) - order(b))];
  const card = lines
    .slice(0, 2)
    .filter((l) => !HAND.test(l.text))
    .flatMap((l) => cardsInText(l.text))
    .find((part) => part.card)?.card;
  // "Overwork: Ann discarded Ambush!" only says why. Where there is room for one sentence, it is what came of that.
  const result = /^[^.:]+: /.test(lines[0]?.text ?? '') ? lines.findIndex((l, i) => i > 0 && !l.isAside) : 0;
  const main = Math.max(0, result);
  const crafted = first.crafted && getCard(first.crafted);
  return (
    <div data-just-now="" className="flex w-full items-start gap-2">
      {faction && <PlayerMark faction={faction} className="size-8" />}
      <div className="min-w-0 flex-1 space-y-0.5">
        {card && (
          <img
            {...reads(card)}
            src={cardArt(card)}
            alt=""
            draggable={false}
            className="float-right mb-1 ml-2 w-16 rounded-md shadow-md max-lg:hidden"
          />
        )}
        <h3 className="flex items-center gap-1.5 text-xs font-semibold text-muted">
          Just now
          {points !== 0 && (
            <span className="rounded-full bg-ink px-2 py-px font-bold text-panel">
              {signed(points)} {Math.abs(points) === 1 ? 'point' : 'points'}
            </span>
          )}
        </h3>
        {/* A long battle has a tray of its own, and the log has the rest. */}
        {lines.slice(0, card ? 2 : 3).map((l, i) => (
          <p
            // biome-ignore lint/suspicious/noArrayIndexKey: two lines can say the same
            key={i}
            data-main={i === main || undefined}
            data-to-you={isToYou(l) || undefined}
            className={i === 0 ? 'leading-snug font-semibold' : 'line-clamp-3 text-sm leading-snug'}
          >
            <WithCards text={l.text.replace(HAND, '$1.')} />
          </p>
        ))}
        {/* What it does from now on. An item is in the log line after it. */}
        {crafted && crafted.kind !== 'item' && <p className="text-sm leading-snug">{cardText(crafted)}</p>}
      </div>
    </div>
  );
}
