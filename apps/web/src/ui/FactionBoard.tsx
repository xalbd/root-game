import type { ReactNode } from 'react';
import { factionUi } from '../factions/index.ts';
import { wayToWin } from '../lib/nearWin.ts';
import { BoardHeads } from './BoardHeads.tsx';
import { BoardFaction } from './board/boardFaction.ts';
import { Power, panelProps, Score, type SeatProps } from './SeatCard.tsx';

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
  const { name, abilities: abilitiesOf, Board, intro, isBot } = factionUi(seat.faction);
  // Beside the button that closes it, there is only room for what the small board doesn't say.
  const hasNumbers = Board && !end;
  const way = wayToWin(seat, props.view, props.names);
  const abilities = abilitiesOf?.(seat.summary, props.settingUp) ?? [];
  return (
    <>
      <div className="flex h-7 items-center gap-2 text-(--on-board)">
        {who}
        {hasNumbers && (
          <span className="text-xs whitespace-nowrap" title="Clearings ruled">
            Rules <strong className="font-semibold">{seat.clearingsRuled}</strong>
          </span>
        )}
        {hasNumbers && (
          <span
            className="flex shrink-0 items-center gap-1 text-xs"
            title="Crafting pieces that can still be used this turn, by suit"
          >
            Crafting <Power crafting={seat.crafting} />
          </span>
        )}
        <p className="flex-auto shrink-0 text-center font-heading text-[1.1875rem] leading-none whitespace-nowrap">
          {name}
        </p>
        {Board && intro && !isBot && <BoardHeads faction={seat.faction} />}
        {Board && way && (
          <p
            className={`shrink-0 rounded-sm px-1.5 py-0.5 text-xs font-semibold ${way.isNear ? 'bg-near-win text-[#1c1c1c]' : 'bg-parchment text-ink'}`}
          >
            {way.text}
          </p>
        )}
        {Board && !way && (
          <ul className="min-w-0 text-[0.6875rem] leading-3.25">
            {abilities.map(({ name, text }) => (
              <li key={name} className="truncate" title={text}>
                <strong className="font-semibold">{name}:</strong> {text}
              </li>
            ))}
          </ul>
        )}
        <Score {...props} />
        {end}
      </div>
      {Board ? (
        <div data-board="" className="contents">
          <BoardFaction value={seat.faction}>
            <Board {...panelProps(props)} />
          </BoardFaction>
        </div>
      ) : (
        instead
      )}
    </>
  );
}
