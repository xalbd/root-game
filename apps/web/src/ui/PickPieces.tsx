import type { Location, MapInfo, PlayerView, Subject } from '@root/engine';
import type { KeyboardEvent, ReactNode } from 'react';
import { subjectName } from '../lib/choiceText.ts';
import { stageOf, type Thing, thingOf } from '../lib/choose.ts';
import type { Names } from '../lib/names.ts';
import { isPieceOnMap } from '../lib/onTable.ts';
import { gesture } from '../lib/store.ts';
import { about } from './AboutPiece.tsx';
import { useAsked } from './board/useAsked.ts';
import type { Layout, Point } from './boardGeometry.ts';
import {
  clearanceAround,
  forestLetterSpot,
  forestTokenSpots,
  SLOT,
  slotSpots,
  TOKEN,
  tokenSpots,
} from './boardGeometry.ts';
import { CrowdCounts, grouped } from './Clearing.tsx';
import { ForestLetter } from './Forest.tsx';

type Piece = { subject: Extract<Subject, { type: 'piece' }>; thing: Thing; spot: Point; size: number };
interface Props {
  map: MapInfo;
  view: PlayerView;
  names: Names;
  layout: Layout;
  forests: { id: string; x: number; y: number; clearings: string[] }[];
}

/**
 * A ring around each piece on the map that can be chosen, such as a building that makes way for another, or around each
 * of those to choose several from, such as what goes along with a move (Law 15.2.4).
 */
export function PickPieces({ map, view, names, layout, forests }: Props) {
  const { decision, draft } = useAsked();
  const stage = decision && stageOf(decision, draft);
  if (stage?.at === 'spread') {
    const { from } = stage.option;
    if (from?.at !== 'clearing' || !stage.spread.every((s) => s.subject?.type === 'piece')) return null;
    const rings = piecesIn(from).map((piece, i) => {
      const entry = stage.spread.find((s) => s.thing === piece.thing);
      if (!entry) return null;
      const { value, max, key } = entry;
      const isFull = value === max || stage.left === 0;
      return (
        <Ring
          // biome-ignore lint/suspicious/noArrayIndexKey: two of a kind only differ by their place
          key={i}
          {...piece}
          label={`${nameOf(piece)}: ${value} of ${max} chosen`}
          isChosen={value > 0}
          onPick={() => gesture({ type: 'add', key, by: isFull ? -1 : 1 })}
        >
          {max > 1 && value > 0 && <Chosen n={value} at={piece.size / 2} />}
        </Ring>
      );
    });
    return (
      <>
        {rings}
        {numbersIn(from)}
      </>
    );
  }
  if (stage?.at !== 'choose' || (stage.facet !== 'subject' && stage.facet !== 'from')) return null;
  const options = stage.choices.flatMap((c) => c.options);
  if (!options.every(isPieceOnMap)) return null;
  const places = new Map(options.flatMap(({ from }) => (from ? [[thingOf(from), from as Location]] : [])));
  return [...places].flatMap(([from, place]) => [
    ...piecesIn(place).map((piece, i) => {
      const { thing } = piece;
      if (
        !options.some((o) => o.from && thingOf(o.from) === from && o.subject && thingOf(o.subject) === thing)
      )
        return null;
      return (
        <Ring
          // biome-ignore lint/suspicious/noArrayIndexKey: two of a kind only differ by their place
          key={`${from} ${i}`}
          {...piece}
          label={nameOf(piece)}
          onPick={() =>
            gesture(
              places.size === 1
                ? { type: 'thing', thing }
                : { type: 'pick', picks: { subject: thing, from } },
            )
          }
        />
      );
    }),
    // The ring would hide them.
    place.at === 'forest' && letterOf(place.forest),
    numbersIn(place),
  ]);

  function numbersIn(place: Location) {
    const clearing = place.at === 'clearing' && view.clearings.find((c) => c.id === place.clearing);
    if (!clearing) return null;
    const { x, y } = layout.at(clearing.id);
    return (
      // biome-ignore lint/a11y/noAriaHiddenOnFocusable: nothing in it can have the focus, and the clearing's name says it
      <g key={`numbers ${clearing.id}`} transform={`translate(${x} ${y})`} aria-hidden="true">
        <CrowdCounts {...{ view, clearing }} />
      </g>
    );
  }
  function letterOf(id: string) {
    const forest = forests.find((f) => f.id === id);
    if (!forest) return null;
    const { x, y } = layout.forest(forest);
    const clearance = clearanceAround(layout, map, { x, y });
    const at = forestLetterSpot(forestTokenSpots(grouped(view.forests?.[id] ?? []), clearance), clearance);
    return (
      <g key={`letter ${id}`} transform={`translate(${x} ${y})`} pointerEvents="none">
        <ForestLetter {...{ id, at }} legal />
      </g>
    );
  }
  function nameOf({ subject }: Piece): string {
    return `${names.seat(subject.seat)}: ${subjectName(subject, names)}`;
  }
  function piecesIn(place: Location): Piece[] {
    const at =
      (kind: 'building' | 'token', size: number, middle: Point) =>
      (p: { seat: number; name: string }, spot: Point | undefined) => {
        const subject = { type: 'piece', seat: p.seat, kind, name: p.name } as const;
        return spot
          ? [{ subject, thing: thingOf(subject), size, spot: { x: middle.x + spot.x, y: middle.y + spot.y } }]
          : [];
      };
    if (place.at === 'forest') {
      const forest = forests.find((f) => f.id === place.forest);
      const tokens = grouped(view.forests?.[place.forest] ?? []);
      if (!forest) return [];
      const letter = layout.forest(forest);
      const spots = forestTokenSpots(tokens, clearanceAround(layout, map, letter));
      return tokens.flatMap((t, i) => at('token', TOKEN, letter)(t, spots[i]));
    }
    const clearing = view.clearings.find((c) => c.id === place.clearing);
    if (!clearing) return [];
    const middle = layout.at(clearing.id);
    const slots = slotSpots(clearing.slots);
    const tokens = grouped(clearing.tokens);
    const inRow = tokenSpots(tokens);
    return [
      ...clearing.buildings.flatMap((b, i) => at('building', SLOT, middle)(b, slots[i])),
      ...tokens.flatMap((t, i) => at('token', TOKEN, middle)(t, inRow[i])),
    ];
  }
}

function Ring({
  thing,
  spot,
  size,
  label,
  isChosen,
  onPick,
  children,
}: Piece & {
  label: string;
  /** Only where several can be chosen. */
  isChosen?: boolean;
  onPick: () => void;
  children?: ReactNode;
}) {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onPick();
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: an HTML button can't be placed inside SVG
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={isChosen}
      data-pick-piece={thing}
      {...about(thing)}
      transform={`translate(${spot.x} ${spot.y})`}
      className="group cursor-pointer outline-none"
      onClick={onPick}
      onKeyDown={onKeyDown}
    >
      <circle r={size / 2 + 6} fill="transparent" stroke="#ffffff" strokeWidth={9} />
      <circle
        r={size / 2 + 6}
        fill="transparent"
        stroke={isChosen ? '#1c1c1c' : 'var(--color-can)'}
        strokeWidth={isChosen ? 6 : 4}
        className="group-focus-visible:[stroke-dasharray:6_4]"
      />
      {children}
    </g>
  );
}

const Chosen = ({ n, at }: { n: number; at: number }) => (
  <g transform={`translate(${at} ${-at})`}>
    <circle r={12} fill="#1c1c1c" stroke="#ffffff" strokeWidth={2.5} />
    <text textAnchor="middle" dominantBaseline="central" fontSize={16} fontWeight={700} fill="#ffffff">
      {n}
    </text>
  </g>
);
