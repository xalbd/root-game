import type { MapInfo } from '@root/engine';
import { landmarkArt } from '../lib/art.ts';
import { type Layout, TOWER, towerSpot } from './boardGeometry.ts';
import { landing } from './boardWater.ts';

const FERRY = { width: 60, height: 45 };

/** The pieces that belong to a map and to nobody: the Ferry and the Tower (Law 25.3.5, 25.4.4). */
export function Landmarks({ map: { ferry, tower }, layout }: { map: MapInfo; layout: Layout }) {
  const water = ferry && landing(ferry, layout);
  const pass = tower && towerSpot(layout.at(tower));
  return (
    <>
      {water && (
        <g
          data-landmark="ferry"
          className="landmark"
          style={{ transform: `translate(${water.x}px, ${water.y}px)` }}
        >
          <title>
            The Ferry. Once in each turn, whoever moves from this clearing may go to any other clearing by the
            lake with it. It goes along, and they draw a card.
          </title>
          <rect
            x={-FERRY.width / 2 - 3}
            y={-FERRY.height / 2 - 3}
            width={FERRY.width + 6}
            height={FERRY.height + 6}
            rx={5}
            fill="#fff"
          />
          <image
            href={landmarkArt('ferry')}
            x={-FERRY.width / 2}
            y={-FERRY.height / 2}
            width={FERRY.width}
            height={FERRY.height}
          />
        </g>
      )}
      {pass && (
        <g data-landmark="tower" transform={`translate(${pass.x} ${pass.y})`}>
          <title>The Tower. Whoever rules this clearing at the end of their Evening scores 1 point.</title>
          <image
            href={landmarkArt('tower')}
            x={-TOWER.width / 2}
            y={-TOWER.height / 2}
            width={TOWER.width}
            height={TOWER.height}
            className="landmark-cut"
          />
        </g>
      )}
    </>
  );
}
