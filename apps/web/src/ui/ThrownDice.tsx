import { factionUi } from '../factions/index.ts';
import type { LoggedBattle } from '../lib/battle.ts';
import type { Names } from '../lib/names.ts';
import { CLEARING, type Point } from './boardGeometry.ts';
import { DieShape } from './Die.tsx';

const SPOT = { x: CLEARING.width / 2, y: CLEARING.height / 2 - 6 };

/** On the lower corners of the clearing, where they cover no pieces. The battle's tray says the same in words. */
export function ThrownDice({ fight, names, at }: { fight: LoggedBattle; names: Names; at: Point }) {
  const { rolls } = fight;
  if (!rolls) return null;
  return (
    <g transform={`translate(${at.x} ${at.y})`} pointerEvents="none" data-dice="">
      {(['attacker', 'defender'] as const).map((side) => {
        const { rolled } = rolls[side];
        const { color } = factionUi(names.faction(fight[side]));
        return (
          <g key={side} transform={`translate(${side === 'attacker' ? -SPOT.x : SPOT.x} ${SPOT.y})`}>
            {/* Another battle is another throw, even with the same numbers. */}
            <g key={`${fight.begun} ${rolled}`} className="die-rolls">
              <circle r={24.5} fill="#1c1c1c" />
              <circle r={23} fill={`var(--color-player-${color})`} />
              <g transform="scale(.36)">
                <DieShape />
              </g>
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={26}
                fontWeight={700}
                fill="#23201a"
              >
                {rolled}
              </text>
            </g>
          </g>
        );
      })}
    </g>
  );
}
