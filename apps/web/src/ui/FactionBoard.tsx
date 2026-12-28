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
  const abilities = (abilitiesOf?.(seat.summary, props.settingUp) ?? []).filter((x) => !x.isOnBoard);
  return (
    <>
      <div className="flex min-h-7 items-center gap-2.5 text-(--on-board)">
        <div className={`min-w-0 ${hasNumbers ? 'shrink-0' : 'flex shrink-0 items-center gap-2.5'}`}>
          <p className="font-heading text-[1.1875rem] leading-5 whitespace-nowrap">{name}</p>
          <div className="flex h-4 items-center gap-2">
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
          </div>
        </div>
        {Board && intro && !isBot && !way && <BoardHeads faction={seat.faction} />}
        {Board && (
          <ul className="min-w-0 flex-1 text-[0.6875rem] leading-3">
            {abilities.map(({ name, text }) => (
              <li key={name} className="mr-2 inline last:mr-0">
                <strong className="font-semibold">{name}:</strong> {text}
              </li>
            ))}
          </ul>
        )}
        {Board && way && (
          <p
            className={`max-w-32 rounded-sm px-1.5 py-0.5 text-xs leading-3.25 font-semibold ${way.isNear ? 'bg-near-win text-[#1c1c1c]' : 'bg-parchment text-ink'}`}
          >
            {way.text}
          </p>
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
