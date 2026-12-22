import type { ReactNode } from 'react';
import { factionUi } from '../factions/index.ts';
import { Power, panelProps, Score, type SeatProps, Standing } from './SeatCard.tsx';

/** What is printed along the top of a faction board, and the board below it, if this faction has one. */
export function FactionBoard({
  who,
  end,
  instead,
  ...props
}: SeatProps & {
  who: ReactNode;
  /** At the far right. */
  end?: ReactNode;
  /** For a faction without a board. */
  instead?: ReactNode;
}) {
  const { seat } = props;
  const { name, ability: abilityOf, Board } = factionUi(seat.faction);
  const ability = abilityOf?.(seat.summary);
  return (
    <>
      <div className="flex h-7 items-center gap-2 text-white">
        {who}
        {Board && (
          <span className="text-xs whitespace-nowrap" title="Clearings ruled">
            Rules <strong className="font-semibold">{seat.clearingsRuled}</strong>
          </span>
        )}
        {Board && (
          <span
            className="flex shrink-0 items-center gap-1 text-xs"
            title="Crafting pieces that can still be used this turn, by suit"
          >
            Crafting{' '}
            <strong className="font-semibold">
              <Power crafting={seat.crafting} />
            </strong>
          </span>
        )}
        <p className="flex-auto shrink-0 text-center font-heading text-[1.1875rem] leading-none whitespace-nowrap">
          {name}
        </p>
        {Board && ability && (
          <p className="line-clamp-2 min-w-0 text-[0.6875rem] leading-3.25" title={ability.text}>
            <strong className="font-semibold">{ability.name}:</strong> {ability.text}
          </p>
        )}
        <Standing {...props} />
        <Score {...props} />
        {end}
      </div>
      {Board ? (
        <div data-board="" className="contents">
          <Board {...panelProps(props)} />
        </div>
      ) : (
        instead
      )}
    </>
  );
}

export const boardColor = (seat: SeatProps['seat']) => ({
  backgroundColor: `var(--color-board-${factionUi(seat.faction).color})`,
});
