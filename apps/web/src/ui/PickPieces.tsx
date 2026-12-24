import type { PlayerView } from '@root/engine';
import { subjectName } from '../lib/choiceText.ts';
import { clearingOfThing, stageOf, thingOf } from '../lib/choose.ts';
import type { Names } from '../lib/names.ts';
import { isPieceOnMap } from '../lib/onTable.ts';
import { gesture } from '../lib/store.ts';
import { useAsked } from './board/useAsked.ts';
import type { Layout } from './boardGeometry.ts';
import { SLOT, slotSpots, TOKEN, tokenSpots } from './boardGeometry.ts';
import { grouped } from './Clearing.tsx';

/** A violet ring around each piece on the map that can be chosen, such as a building that makes way for another. */
export function PickPieces({ view, names, layout }: { view: PlayerView; names: Names; layout: Layout }) {
  const { decision, draft } = useAsked();
  const stage = decision && stageOf(decision, draft);
  if (stage?.at !== 'choose' || stage.facet !== 'subject') return null;
  const options = stage.choices.flatMap((c) => c.options);
  const id = clearingOfThing(stage.known.from ?? '');
  const clearing = view.clearings.find((c) => c.id === id);
  if (!clearing || !options.every(isPieceOnMap)) return null;

  const slots = slotSpots(clearing.slots);
  const tokens = grouped(clearing.tokens);
  const inRow = tokenSpots(tokens);
  const pieces = [
    ...clearing.buildings.map((b, i) => ({ ...b, kind: 'building' as const, spot: slots[i], size: SLOT })),
    ...tokens.map((t, i) => ({ ...t, kind: 'token' as const, spot: inRow[i], size: TOKEN })),
  ];
  const at = layout.at(clearing.id);
  return pieces.map(({ seat, name, kind, spot, size }, i) => {
    const subject = { type: 'piece', seat, kind, name } as const;
    const thing = thingOf(subject);
    const isOffered = options.some((o) => o.subject && thingOf(o.subject) === thing);
    if (!isOffered || !spot) return null;
    const onPick = () => gesture({ type: 'thing', thing });
    return (
      // biome-ignore lint/a11y/useSemanticElements: an HTML button can't be placed inside SVG
      <g
        // biome-ignore lint/suspicious/noArrayIndexKey: two of a kind only differ by their place
        key={i}
        role="button"
        tabIndex={0}
        aria-label={`${names.seat(seat)}: ${subjectName(subject, names)}`}
        data-pick-piece={thing}
        transform={`translate(${at.x + spot.x} ${at.y + spot.y})`}
        className="group cursor-pointer outline-none"
        onClick={onPick}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          onPick();
        }}
      >
        <circle r={size / 2 + 6} fill="transparent" stroke="#ffffff" strokeWidth={9} />
        <circle
          r={size / 2 + 6}
          fill="transparent"
          stroke="var(--color-can)"
          strokeWidth={4}
          className="group-focus-visible:[stroke-dasharray:6_4]"
        />
      </g>
    );
  });
}
