import { type KeepersSummary, RELICS, type SeatView, type Slot } from '@root/engine';
import { count, join, suitName } from '../../lib/names.ts';
import { Fact, Facts } from '../../ui/Facts.tsx';
import { CardIcon, SuitIcon } from '../../ui/icons.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import type { PanelProps } from '../types.ts';
import { suitsIn } from './retinue.ts';
import { RELIC_NAMES, SLOT_IDS, SLOTS } from './words.ts';

export function KeepersStrip({ seat }: PanelProps) {
  const { recovered, draw, day } = seat.summary as KeepersSummary;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
      <ul aria-label="Retinue" className="grid grid-cols-3 gap-1 text-xs">
        {SLOT_IDS.map((slot) => (
          <Column key={slot} {...{ seat, slot }} isNow={day?.slot === slot} />
        ))}
      </ul>
      <Facts>
        {RELICS.map((relic) => (
          <Fact
            key={relic}
            label={`${RELIC_NAMES[relic].many} recovered`}
            title={`Has recovered ${recovered[relic].length} of 4 ${RELIC_NAMES[relic].many}${recovered[relic].length > 0 ? `, worth ${join(recovered[relic].map(String))}` : ''}`}
            icon={<PieceIcon faction={seat.faction} kind="token" name={relic} />}
          >
            {recovered[relic].length}
          </Fact>
        ))}
        <Fact label="Draws" title={`Draws ${count(draw, 'card')} every Evening`} icon={<CardIcon />}>
          +{draw}
        </Fact>
      </Facts>
    </div>
  );
}

/** The suits of the cards in it, because those say where it can act. */
function Column({ seat, slot, isNow }: { seat: SeatView; slot: Slot; isNow: boolean }) {
  const suits = suitsIn(seat, slot);
  const { name, short } = SLOTS[slot];
  return (
    <li
      title={`${name}: ${join(suits.map(suitName)) || 'nobody'}`}
      className={`min-w-0 rounded border px-1 ${isNow ? 'border-ink bg-panel' : 'border-line'}`}
    >
      <span className="block truncate leading-4 font-semibold">{short}</span>
      <span className="flex h-4.5 items-center overflow-hidden">
        {suits.length === 0 && <span className="text-muted">none</span>}
        {suits.map((suit, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: two of a suit are alike
          <span key={i} className={`shrink-0 ${i > 0 && suits.length > 3 ? '-ml-1.5' : ''}`}>
            <SuitIcon suit={suit} className="size-4" />
          </span>
        ))}
      </span>
    </li>
  );
}
