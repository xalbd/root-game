import { type CardId, getHireling, type HirelingView, type PlayerView, type Seat } from '@root/engine';
import { hirelingCard } from '../lib/art.ts';
import { actingHireling, controlText, hiresText, isUseOf } from '../lib/hirelings.ts';
import type { Names } from '../lib/names.ts';
import { gesture } from '../lib/store.ts';
import { useAsked } from './board/useAsked.ts';
import { reads } from './CardZoom.tsx';
import { HeldItems } from './HeldItems.tsx';
import { PlayerMark } from './PlayerMark.tsx';
import { WoodenIcon } from './Wooden.tsx';

interface Props {
  view: PlayerView;
  names: Names;
  onCard: (card: CardId) => void;
}

/** The hirelings in play, each with who controls it and for how long (Law 22.1). */
export function Hirelings({ view, names, onCard }: Props) {
  const { hirelings = [], hiring } = view;
  if (hirelings.length === 0) return null;
  // Whoever is choosing one now needs no reminder.
  const isChoosing = (seat: Seat) =>
    view.waitingOn.some((w) => w.seat === seat && w.kind === 'hirelings.take');
  const soon = view.seats.filter(({ seat }) => (hiring?.earned[seat] ?? 0) > 0 && !isChoosing(seat));
  return (
    <section
      aria-label="Hirelings"
      data-hirelings=""
      className="grid gap-1 rounded-lg bg-[#0003] p-1 text-xs"
    >
      <ul className="grid grid-cols-3 gap-1">
        {hirelings.map((h) => (
          <li key={h.seat} className="grid min-w-0">
            <Hireling hireling={h} {...{ view, names, onCard }} />
          </li>
        ))}
      </ul>
      {hirelings.flatMap((h) =>
        (h.cards ?? []).map((card) => (
          <button
            key={card}
            type="button"
            {...reads(card)}
            className="cursor-pointer px-1 text-left leading-tight text-on-wood"
            onClick={() => onCard(card)}
          >
            {getHireling(h.id).name}: <b>{names.card(card)}</b> can pay for crafting.
          </button>
        )),
      )}
      {/* What the Exile can use, and how many hits it can roll. */}
      {hirelings.map(
        ({ seat, id, items }) =>
          items.length > 0 && (
            <div key={seat} className="flex items-center gap-1 px-1 text-on-wood">
              <span>{getHireling(id).name}:</span>
              <HeldItems items={items} />
            </div>
          ),
      )}
      {soon.map(({ seat }) => (
        <p key={seat} className="px-1 leading-tight text-on-wood">
          {hiresText(seat, view, names)}
        </p>
      ))}
    </section>
  );
}

/** Pressing it uses it or chooses it, if that is possible now. Otherwise it opens the card. */
function Hireling({ hireling: h, view, names, onCard }: Props & { hireling: HirelingView }) {
  const { decision, draft } = useAsked();
  const { name } = getHireling(h.id);
  const uses = decision?.options.filter((o) => isUseOf(o.action, h.id)) ?? [];
  const chosen = decision?.options.find((o) => o.hireling === h.seat);
  const [use] = uses;
  const isChosen = draft.steps.some((s) => s.action !== undefined && s.action === use?.action);
  const isOne = uses.every((o) => o.action === use?.action);
  const picks = chosen ? { id: chosen.id } : use && isOne ? { action: use.action } : null;
  const card = hirelingCard(h.id);
  const by = view.seats.find((s) => s.seat === h.controller);
  const isFree = by === undefined;
  const isActing = actingHireling(view) === h;
  return (
    <button
      type="button"
      {...reads(card)}
      aria-pressed={use && isOne ? isChosen : undefined}
      data-hireling={h.id}
      data-acting={isActing || undefined}
      className={`grid min-w-0 cursor-pointer grid-cols-1 content-between gap-0.5 rounded-md border border-edge p-1 text-left ${
        isChosen
          ? 'board-piece-on bg-ink text-panel'
          : isActing
            ? 'bg-ink text-panel outline-2 outline-panel'
            : `bg-parchment ${picks ? 'board-piece-can' : ''}`
      }`}
      onClick={() => (picks ? gesture({ type: 'pick', picks, isBrief: true }) : onCard(card))}
    >
      <span className="flex items-center gap-1">
        <WoodenIcon faction={h.id} className="size-6 shrink-0" />
        <span className="line-clamp-2 min-w-0 py-0.5 text-[0.6875rem] leading-3 font-semibold tracking-tight">
          {name}
        </span>
      </span>
      <span className="flex h-4 items-center gap-0.5" title={controlText(h, names)}>
        {isFree ? (
          <span className="opacity-75">For hire</span>
        ) : (
          <>
            <PlayerMark faction={by.faction} className="size-4" />
            <span className="min-w-0 truncate tracking-tight">
              {by.seat === view.you ? 'You' : names.seat(by.seat)}
            </span>
            <Markers n={h.left} />
          </>
        )}
        <span className="sr-only">
          . {isActing && 'They act now. '}
          {controlText(h, names)} {picks ? (chosen ? 'Choose them' : 'Use them') : 'Read the card'}
        </span>
      </span>
    </button>
  );
}

/** Control markers, of which one goes at the end of each turn. More than three would push the name aside. */
const Markers = ({ n }: { n: number }) => (
  <span aria-hidden="true" className="-mr-0.75 ml-auto flex shrink-0">
    {n > 3 && <b className="mr-0.5">{n}</b>}
    {Array.from({ length: n > 3 ? 1 : n }, (_, i) => (
      <svg
        // biome-ignore lint/suspicious/noArrayIndexKey: markers are all alike
        key={i}
        aria-hidden="true"
        viewBox="0 0 12 12"
        // They lie on each other, so that the name has room.
        className={`size-2.75 ${i === 0 ? '' : n > 2 ? '-ml-2' : '-ml-1.25'}`}
      >
        <path
          d="M6 .8Q7.6-.4 9 1.2Q11.6 1.4 11 3.8Q12.4 6 11 8.2Q11.6 10.8 9 10.8Q7.6 12.4 6 11.2Q4.4 12.4 3 10.8Q.4 10.8 1 8.2Q-.4 6 1 3.8Q.4 1.4 3 1.2Q4.4-.4 6 .8Z"
          fill="#4c4a24"
        />
        <path d="M3.4 3.4L8.6 2.8L9 8.4L3.2 9Z" fill="#ecd9a8" />
        <circle cx={5.2} cy={7.6} r={1.2} fill="#c5401f" />
      </svg>
    ))}
  </span>
);
