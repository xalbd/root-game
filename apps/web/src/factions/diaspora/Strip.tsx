import type { DiasporaSummary } from '@root/engine';
import { count } from '../../lib/names.ts';
import { Fact, Facts, SupplyFact } from '../../ui/Facts.tsx';
import { CardIcon } from '../../ui/icons.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import type { PanelProps } from '../types.ts';
import { SuitPoints } from './SuitPoints.tsx';

export function DiasporaStrip({ seat }: PanelProps) {
  const { left, peaceful, militant, draw, points } = seat.summary as DiasporaSummary;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
      <Facts>
        <SupplyFact
          seat={seat.seat}
          piece={{ kind: 'token', name: 'peaceful' }}
          label="Peaceful enclaves"
          title={`Peaceful enclaves on the map, with ${left} of either kind left to place`}
          icon={<PieceIcon faction={seat.faction} kind="token" name="peaceful" />}
        >
          {peaceful}
        </SupplyFact>
        <SupplyFact
          seat={seat.seat}
          piece={{ kind: 'token', name: 'militant' }}
          label="Militant enclaves"
          title="Militant enclaves on the map: each must battle every Evening, if anyone else is there"
          icon={<PieceIcon faction={seat.faction} kind="token" name="militant" />}
        >
          {militant}
        </SupplyFact>
        <Fact label="Draws" title={`Draws ${count(draw, 'card')} every Evening`} icon={<CardIcon />}>
          +{draw}
        </Fact>
      </Facts>
      <div
        className="flex min-h-6 items-center justify-between gap-2 text-xs"
        title="What they score every Evening for spending a card of a suit"
      >
        A card scores <SuitPoints points={points} />
      </div>
    </div>
  );
}
