import type { Marks } from '../lib/choose.ts';
import { clearingOfThing } from '../lib/choose.ts';
import { CLEARING, type Layout } from './boardGeometry.ts';

const HEIGHT = 26;
/** Of one letter of the text below, on average. */
const LETTER = 8.6;

/** On the lower edge of a clearing that can be chosen: what it costs more than the others. */
export const NoteTags = ({ notes, layout }: Pick<Marks, 'notes'> & { layout: Layout }) =>
  [...notes].map(([thing, text]) => {
    const id = clearingOfThing(thing);
    if (id === null) return null;
    const width = text.length * LETTER + 20;
    const { x, y } = layout.at(id);
    const middle = Math.min(Math.max(x, width / 2 + 2), layout.width - width / 2 - 2);
    const top = Math.min(y + CLEARING.height / 2 - 10, layout.height - HEIGHT - 3);
    return (
      // biome-ignore lint/a11y/noAriaHiddenOnFocusable: nothing in it can have the focus, and the clearing's name says it
      <g key={id} data-note={id} aria-hidden="true" pointerEvents="none">
        <rect
          x={middle - width / 2}
          y={top}
          width={width}
          height={HEIGHT}
          rx={HEIGHT / 2}
          fill="#1c1c1c"
          stroke="#fff"
          strokeWidth={2}
        />
        <text
          x={middle}
          y={top + HEIGHT / 2}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={17}
          fontWeight={600}
          fill="#fff"
        >
          {text}
        </text>
      </g>
    );
  });
