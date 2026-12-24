import type { CultSummary } from '@root/engine';
import { suitName } from '../../lib/names.ts';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { Fact, Facts } from '../../ui/Facts.tsx';
import { SuitIcon } from '../../ui/icons.tsx';
import { SupplyPiece } from '../../ui/PieceIcon.tsx';
import type { PanelProps } from '../types.ts';
import { parts } from './explains.ts';
import { NextOutcast } from './NextOutcast.tsx';
import { GARDENS, SUITS } from './words.ts';

export function CultStrip({ seat }: PanelProps) {
  const { outcast, hated, gardens } = seat.summary as CultSummary;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
      <ul aria-label="Gardens" className="flex gap-1 text-xs">
        {SUITS.map((suit) => {
          const { built, points } = gardens[suit];
          return (
            <li
              key={suit}
              title={`${suitName(suit)} gardens on the map: ${built}. A ${suit} card scores ${points}.`}
              className="flex flex-1 items-center justify-center gap-1 rounded border border-line bg-panel px-1"
            >
              <SupplyPiece seat={seat.seat} faction="cult" kind="building" name={GARDENS[suit]} />
              <span className="sr-only">{suitName(suit)} gardens: </span>
              <strong className="text-base leading-5 tabular-nums">{built}</strong>
              <span className="sr-only">, a card scores </span>
              <span className="ml-0.5 inline-flex items-center">
                <LaurelIcon />+{points}
              </span>
            </li>
          );
        })}
      </ul>
      <Facts>
        <Fact label="Outcast" title={parts.outcast?.text ?? ''} unit={hated ? 'Hated Outcast' : 'Outcast'}>
          {outcast ? (
            <>
              <SuitIcon suit={outcast} className="size-5" />
              <span className="sr-only">
                {suitName(outcast)}
                {hated && ', Hated'}
              </span>
            </>
          ) : (
            '?'
          )}
        </Fact>
        <Fact
          label="Acolytes"
          title={parts.acolytes?.text ?? ''}
          unit={seat.boxed === 1 ? 'acolyte' : 'acolytes'}
        >
          {seat.boxed}
        </Fact>
        <NextOutcast seat={seat} />
      </Facts>
    </div>
  );
}
