import { type Item, itemSupply, type PlayerView } from '@root/engine';
import { itemArt } from '../lib/art.ts';
import { count, itemName } from '../lib/names.ts';
import type { Layout } from './boardGeometry.ts';

export const ITEMS = Object.entries(itemSupply) as [Item, number][];
/** Where cards and items are on the page, for whatever flies there. */
export const supplyOf = (item: Item) => `supply ${item}`;
const SIZE = 39;
const STEP = 43;
/** Between the first two clearings, above the path. */
const AT = { x: 214, y: 7 };

/** The items left to craft, in two rows at the upper edge, where they are printed. Whoever crafts one leaves its outline. */
export function MapItems({ view, layout }: { view: PlayerView; layout: Layout }) {
  if (layout.width < 1000) return null;
  const leftOf = (item: Item) => view.itemSupply.filter((x) => x.item === item).length;
  return (
    // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: nothing here can be clicked
    <g
      data-map-items=""
      role="img"
      aria-label={`Items left to craft: ${ITEMS.map(([item]) => `${itemName(item)} ${leftOf(item)}`).join(', ')}`}
      transform={`translate(${AT.x} ${AT.y})`}
    >
      {ITEMS.map(([item, start], column) => {
        const left = leftOf(item);
        return (
          <g key={item} transform={`translate(${column * STEP} 0)`}>
            <title>{`${itemName(item)}: ${count(left, 'left', 'left')} to craft`}</title>
            {Array.from({ length: start }, (_, row) => (
              <g
                // biome-ignore lint/suspicious/noArrayIndexKey: places on the map
                key={row}
                // Where the next one is taken from, or where the last one was.
                data-zone={row === Math.min(left, start - 1) ? supplyOf(item) : undefined}
                transform={`translate(0 ${row * STEP})`}
              >
                {row < left ? (
                  <>
                    <rect x={1} y={2.5} width={SIZE} height={SIZE} rx={6} fill="#0007" />
                    <image href={itemArt(item)} width={SIZE} height={SIZE} />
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
          </g>
        );
      })}
    </g>
  );
}
