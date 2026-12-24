import { type Item, itemSupply, type PlayerView } from '@root/engine';
import { itemArt, landmarkArt } from '../lib/art.ts';
import { count, itemName } from '../lib/names.ts';
import { type Layout, SUPPLY } from './boardGeometry.ts';

export const ITEMS = Object.entries(itemSupply) as [Item, number][];
/** Where cards and items are on the page, for whatever flies there. */
export const supplyOf = (item: Item) => `supply ${item}`;
const SIZE = 39;
const STEP = SUPPLY.step;

/** The items left to craft, in two rows at the upper edge, where they are printed. Whoever crafts one leaves its outline. */
export function MapItems({
  view,
  layout,
  aside = false,
}: {
  view: PlayerView;
  layout: Layout;
  /** Something else on the map is being chosen. */
  aside?: boolean;
}) {
  if (layout.width < SUPPLY.minWidth) return null;
  const leftOf = (item: Item) => view.itemSupply.filter((x) => x.item === item).length;
  return (
    // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: nothing here can be clicked
    <g
      data-map-items=""
      role="img"
      aria-label={`Items left to craft: ${ITEMS.map(([item]) => `${itemName(item)} ${leftOf(item)}`).join(', ')}`}
      transform={`translate(${layout.supply.x} ${layout.supply.y})`}
    >
      {ITEMS.map(([item, start], column) => {
        const left = leftOf(item);
        return (
          <g key={item} className="map-item" transform={`translate(${column * STEP} 0)`}>
            {/* Between them as well, so that nothing flickers. */}
            <rect width={STEP} height={2 * STEP} fill="transparent" />
            {Array.from({ length: start }, (_, row) => (
              <g
                // biome-ignore lint/suspicious/noArrayIndexKey: places on the map
                key={row}
                // Where the next one is taken from, or where the last one was.
                data-zone={row === Math.min(left, start - 1) ? supplyOf(item) : undefined}
                opacity={aside ? 0.6 : 1}
                transform={`translate(0 ${row * STEP})`}
              >
                {row < left ? (
                  <>
                    <rect x={1} y={2.5} width={SIZE} height={SIZE} rx={6} fill="#0007" />
                    <image href={itemArt(item)} width={SIZE} height={SIZE} />
                    {view.forge?.includes(item) && <Forged />}
                  </>
                ) : (
                  <>
                    <rect
                      x={2}
                      y={2}
                      width={SIZE - 4}
                      height={SIZE - 4}
                      rx={5}
                      fill="#2a2119"
                      fillOpacity={0.6}
                      stroke="#efe3c8"
                      strokeOpacity={0.75}
                      strokeWidth={1.5}
                    />
                    <image
                      href={itemArt(item)}
                      x={5}
                      y={5}
                      width={SIZE - 10}
                      height={SIZE - 10}
                      opacity={0.3}
                      className="grayscale"
                    />
                  </>
                )}
              </g>
            ))}
            <Large {...{ item, left }} isForged={view.forge?.includes(item) ?? false} />
          </g>
        );
      })}
    </g>
  );
}

/** It lies on the card of the Legendary Forge (Law 24). */
const Forged = () => (
  <g data-forged="">
    <circle cx={SIZE - 5} cy={SIZE - 5} r={10} fill="#fffdf8" stroke="#1c1c1c" strokeWidth={1.5} />
    <image href={landmarkArt('legendaryforge')} x={SIZE - 13} y={SIZE - 11} width={16} height={11} />
  </g>
);

const TIP = { width: 230, picture: 110, height: 152 };
/** Below an item while it is pointed at. On a small screen those on the map are hard to tell apart. */
const Large = ({ item, left, isForged }: { item: Item; left: number; isForged: boolean }) => (
  <g className="map-item-large" transform={`translate(${(SIZE - TIP.width) / 2} ${2 * STEP + 4})`}>
    <rect width={TIP.width} height={TIP.height} rx={8} fill="#0006" transform="translate(2 4)" />
    <rect
      width={TIP.width}
      height={TIP.height}
      rx={8}
      fill="var(--color-panel)"
      stroke="var(--color-ink)"
      strokeWidth={1.5}
    />
    <image
      href={itemArt(item)}
      x={(TIP.width - TIP.picture) / 2}
      y={8}
      width={TIP.picture}
      height={TIP.picture}
    />
    <text
      x={TIP.width / 2}
      y={139}
      textAnchor="middle"
      fontSize={18}
      fontWeight={600}
      fill="var(--color-ink)"
    >
      {`${itemName(item)}: ${count(left, 'left', 'left')} ${isForged ? 'at the Forge' : 'to craft'}`}
    </text>
  </g>
);
