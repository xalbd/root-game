import { type CorvidSummary, PLOTS } from '@root/engine';
import { count } from '../../lib/names.ts';
import { LaurelIcon } from '../../ui/board/Laurel.tsx';
import { Fact, Facts } from '../../ui/Facts.tsx';
import { CardIcon } from '../../ui/icons.tsx';
import { PieceIcon } from '../../ui/PieceIcon.tsx';
import type { PanelProps } from '../types.ts';
import { PLOT_WORDS } from './words.ts';

export function CorvidStrip({ seat }: PanelProps) {
  const { up, down, points, draw } = seat.summary as CorvidSummary;
  const open = Object.values(up);
  return (
    <Facts>
      <Fact
        label="Face-down plots"
        title={`${count(down.length, 'plot')} face down. Nobody else knows which ones.`}
        icon={<PieceIcon faction={seat.faction} kind="token" name="plot" />}
      >
        {down.length}
      </Fact>
      {PLOTS.filter((plot) => open.includes(plot)).map((plot) => (
        <Fact
          key={plot}
          label={`${PLOT_WORDS[plot].name}, face up`}
          title={`${PLOT_WORDS[plot].name}, face up. ${PLOT_WORDS[plot].text}`}
          icon={<PieceIcon faction={seat.faction} kind="token" name={plot} />}
        >
          {open.filter((x) => x === plot).length}
        </Fact>
      ))}
      <Fact
        label="Next flip"
        title={`Next flip: the next plot they turn up scores ${count(points, 'point')}`}
        icon={<LaurelIcon />}
      >
        +{points}
      </Fact>
      <Fact label="Draws" title={`Draws ${count(draw, 'card')} every Evening`} icon={<CardIcon />}>
        +{draw}
      </Fact>
    </Facts>
  );
}
