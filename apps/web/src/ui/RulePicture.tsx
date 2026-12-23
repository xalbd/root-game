import { type FactionId, OFFERED_FACTIONS } from '@root/engine';
import type { ReactNode } from 'react';
import { factionUi } from '../factions/index.ts';
import { cardArt } from '../lib/art.ts';
import type { RulePictureId } from '../lib/basics.ts';
import { PHASES } from './Banner.tsx';
import { RulerShield } from './Clearing.tsx';
import { DieShape } from './Die.tsx';
import { WoodenShape } from './Wooden.tsx';

const WIDTH = 240;
const HEIGHT = 76;
const INK = '#1c1c1c';
/** Whoever happens to be first, only as an example. */
const [ONE, TWO] = OFFERED_FACTIONS as [FactionId, FactionId];
const colorOf = (faction: FactionId) => `var(--color-player-${factionUi(faction).color})`;

/** What a rule is about, drawn with the same pieces as on the table. The text beside it says it all, so it is decoration only. */
export const RulePicture = ({ id }: { id: RulePictureId }) => (
  <svg
    viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
    className="my-1.5 w-full rounded-md bg-meadow"
    aria-hidden="true"
    strokeLinejoin="round"
  >
    {PICTURES[id]()}
  </svg>
);

const Warrior = ({ faction, x, y }: { faction: FactionId; x: number; y: number }) => (
  <g transform={`translate(${x} ${y}) scale(15)`}>
    <WoodenShape faction={faction} />
  </g>
);

/** A clearing in the colour of whoever rules it, and its shield. */
function Place({
  x,
  width,
  ruler,
  suit,
  children,
}: {
  x: number;
  width: number;
  ruler?: FactionId;
  suit: 'fox' | 'mouse' | 'rabbit';
  children?: ReactNode;
}) {
  const box = (inset: number) => ({
    x: x + inset,
    y: 13 + inset,
    width: width - 2 * inset,
    height: 54 - 2 * inset,
    rx: 16 - inset,
  });
  return (
    <>
      <rect
        {...box(0)}
        fill={ruler ? colorOf(ruler) : 'var(--color-path-edge)'}
        stroke={INK}
        strokeWidth={2}
      />
      <rect {...box(4)} fill={`var(--color-ground-${suit})`} stroke={INK} strokeWidth={1.5} />
      {children}
      {ruler && (
        <g transform={`translate(${x + width - 5} 20) scale(.72)`}>
          <RulerShield faction={ruler} />
        </g>
      )}
    </>
  );
}

const Rolled = ({ x, faction, value }: { x: number; faction: FactionId; value: number }) => (
  <g transform={`translate(${x} 38)`}>
    <circle r={25} fill={colorOf(faction)} stroke={INK} strokeWidth={1.5} />
    <g transform="scale(.42)">
      <DieShape />
    </g>
    <text textAnchor="middle" dominantBaseline="central" fontSize={18} fontWeight={700} fill="#23201a">
      {value}
    </text>
  </g>
);

/** Its upper part, or the lower one with what it costs and does. */
const Card = ({
  card,
  x,
  turn = 0,
  isLower = false,
}: {
  card: string;
  x: number;
  turn?: number;
  isLower?: boolean;
}) => (
  <image
    href={cardArt(card)}
    x={x}
    y={isLower ? -16 : 5}
    width={62}
    height={86}
    transform={`rotate(${turn} ${x + 31} 48)`}
    preserveAspectRatio="xMidYMin slice"
  />
);

const Arrow = ({ from, to }: { from: number; to: number }) => (
  <g fill="none" strokeLinecap="round">
    {[INK, '#fff8ea'].map((color, i) => (
      <path
        key={color}
        d={`M${from} 40H${to}m-9-8l9 8l-9 8`}
        stroke={color}
        strokeWidth={i === 0 ? 9 : 4.5}
      />
    ))}
  </g>
);

/** Drawn only when shown: the factions aren't known yet while this file loads. */
const PICTURES: Record<RulePictureId, () => ReactNode> = {
  winning: () => (
    <g fontSize={19} fontWeight={700} textAnchor="middle">
      {[27, 28, 29, 30].map((points, i) => (
        <g key={points} transform={`translate(${30 + i * 60} 47)`}>
          <rect
            x={-30}
            y={-18}
            width={60}
            height={36}
            fill={points === 30 ? '#e3cd92' : '#fbf5e4'}
            stroke="#5b4a33"
            strokeWidth={1.5}
          />
          {points !== 28 && points !== 30 && (
            <text dominantBaseline="central" fill="#23201a">
              {points}
            </text>
          )}
        </g>
      ))}
      <Warrior faction={TWO} x={90} y={43} />
      <Warrior faction={ONE} x={210} y={43} />
    </g>
  ),
  turn: () =>
    Object.entries(PHASES).map(([phase, name], i) => (
      <g key={phase} transform={`translate(12 ${5 + i * 23})`}>
        <image
          href={`/art/phases/${phase}.webp`}
          width={216}
          height={20}
          preserveAspectRatio="xMidYMid slice"
        />
        <text
          x={10}
          y={15}
          fontSize={15}
          className="font-heading"
          fill={phase === 'evening' ? '#fff8ea' : '#23201a'}
        >
          {name}
        </text>
      </g>
    )),
  ruling: () => (
    <Place x={50} width={140} ruler={ONE} suit="rabbit">
      <Warrior faction={ONE} x={79} y={41} />
      <Warrior faction={ONE} x={109} y={41} />
      <Warrior faction={TWO} x={157} y={41} />
    </Place>
  ),
  moving: () => (
    <>
      <path d="M60 40H180" stroke="var(--color-path-edge)" strokeWidth={22} />
      <path d="M60 40H180" stroke="var(--color-path)" strokeWidth={19} />
      <Place x={8} width={84} ruler={ONE} suit="fox">
        <Warrior faction={ONE} x={35} y={41} />
        <Warrior faction={ONE} x={63} y={41} />
      </Place>
      <Place x={148} width={84} suit="mouse" />
      <Arrow from={100} to={140} />
    </>
  ),
  battle: () => (
    <>
      {/* As many as their dice say: nobody rolls more hits than they have warriors (Law 4.3.3.1). */}
      {[20, 46, 72].map((x) => (
        <Warrior key={x} faction={ONE} x={x} y={39} />
      ))}
      <Rolled x={117} faction={ONE} value={3} />
      <Rolled x={173} faction={TWO} value={1} />
      <Warrior faction={TWO} x={220} y={39} />
    </>
  ),
  ambush: () => (
    <>
      <Card card="ambush-fox" x={62} turn={-5} />
      <Card card="ambush-bird" x={116} turn={5} />
    </>
  ),
  cards: () => (
    <>
      <Card card="travel-gear-fox" x={62} turn={-5} isLower />
      <Card card="travel-gear-mouse" x={116} turn={5} isLower />
    </>
  ),
  dominance: () => (
    <>
      <Card card="dominance-fox" x={8} />
      {[78, 130, 182].map((x) => (
        <Place key={x} x={x} width={46} ruler={ONE} suit="fox" />
      ))}
    </>
  ),
};
