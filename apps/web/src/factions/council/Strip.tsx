import { ASSEMBLY_COUNT, type CouncilSummary, LOYALIST_LIMIT } from '@root/engine';
import { count } from '../../lib/names.ts';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { Revealed } from '../../ui/board/Revealed.tsx';
import { Fact, Facts, SupplyFact } from '../../ui/Facts.tsx';
import { CardIcon } from '../../ui/icons.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import type { PanelProps } from '../types.ts';
import { Loyalists } from './Loyalists.tsx';

export function CouncilStrip({ seat }: PanelProps) {
  const { left, governing, loyalists, draw, points } = seat.summary as CouncilSummary;
  const closed = ASSEMBLY_COUNT - left - governing;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
      <Facts>
        <SupplyFact
          seat={seat.seat}
          piece={{ kind: 'token', name: 'assembly' }}
          label="Closed assemblies"
          title={`Closed assemblies on the map, with ${left} left to place`}
          icon={<PieceIcon faction={seat.faction} kind="token" name="assembly" />}
        >
          {closed}
        </SupplyFact>
        <Fact
          label="Governing assemblies"
          title="Governing assemblies: the others can't craft, or place, take, remove or flip pieces there, except in battle"
          icon={<PieceIcon faction={seat.faction} kind="token" name="governing" />}
        >
          {governing}
        </Fact>
        <Fact
          label="Next Evening"
          title={`Scores ${count(points, 'point')} next Evening as things stand, for assemblies where others have buildings or tokens`}
          icon={<LaurelIcon />}
        >
          +{points}
        </Fact>
        <Fact
          label="Draws"
          title={`Draws ${count(draw + 1, 'card')} every Evening, or 1 after crafting`}
          icon={<CardIcon />}
        >
          +{draw + 1}
        </Fact>
      </Facts>
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-1.5 gap-y-1 text-xs">
        <span
          className="flex items-center gap-1.5"
          title={`${count(loyalists, 'Loyalist')} of ${LOYALIST_LIMIT}: warriors who can be placed at an assembly`}
        >
          Loyalists <Loyalists n={loyalists} className="size-5" />
        </span>
        <Revealed seat={seat} />
      </div>
    </div>
  );
}
