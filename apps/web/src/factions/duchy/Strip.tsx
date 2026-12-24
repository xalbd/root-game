import { type DuchySummary, MINISTERS } from '@root/engine';
import { count, warriors } from '../../lib/names.ts';
import { Fact, Facts, SupplyFact } from '../../ui/Facts.tsx';
import { CardIcon } from '../../ui/icons.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import { WoodenIcon } from '../../ui/Wooden.tsx';
import type { PanelProps } from '../types.ts';
import { parts } from './explains.ts';
import { Face } from './Ministers.tsx';
import { DEEDS } from './words.ts';

const PIECES = [
  { name: 'citadel', kind: 'building', one: 'Citadels', part: 'buildings' },
  { name: 'market', kind: 'building', one: 'Markets', part: 'buildings' },
  { name: 'tunnel', kind: 'token', one: 'Tunnels', part: 'tunnels' },
] as const;

export function DuchyStrip({ seat }: PanelProps) {
  const { swayed, built, recruit, draw, turn } = seat.summary as DuchySummary;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
      {swayed.length === 0 ? (
        <p className="text-xs text-muted">No ministers yet</p>
      ) : (
        <ul aria-label="Swayed ministers" className="flex min-w-0 gap-1 text-xs">
          {swayed.map((id) => {
            const { name, rank } = MINISTERS[id];
            const isDone = turn?.worked.includes(id);
            return (
              <li
                key={id}
                title={`${name}, a ${rank}. ${DEEDS[id].text}${isDone ? ' Has acted this turn.' : ''}`}
                className={`flex h-7 min-w-0 flex-1 items-center gap-1 overflow-hidden rounded border border-line bg-panel ${swayed.length > 3 ? 'justify-center' : 'pr-1'}`}
              >
                <Face id={id} className="h-full w-7" />
                <span className={swayed.length > 3 ? 'sr-only' : 'truncate font-semibold'}>{name}</span>
              </li>
            );
          })}
        </ul>
      )}
      <Facts>
        {PIECES.map(({ name, kind, one, part }) => (
          <SupplyFact
            key={name}
            seat={seat.seat}
            piece={{ kind, name }}
            label={`${one} on the map`}
            title={`${one} on the map. ${parts[part]?.text ?? ''}`}
            icon={<PieceIcon faction={seat.faction} kind={kind} name={name} />}
          >
            {built[name]}
          </SupplyFact>
        ))}
        <Fact
          label="Recruits"
          title={`Places ${warriors(recruit)} in the Burrow every Birdsong`}
          icon={<WoodenIcon faction={seat.faction} className="size-4.5" />}
        >
          +{recruit}
        </Fact>
        <Fact label="Draws" title={`Draws ${count(draw, 'card')} every Evening`} icon={<CardIcon />}>
          +{draw}
        </Fact>
      </Facts>
    </div>
  );
}
