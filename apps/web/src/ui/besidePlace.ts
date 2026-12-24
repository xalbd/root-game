export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
/** Something that had better not be covered, and how bad that would be. */
export interface Kept {
  box: Box;
  weight: number;
}

/** Per covered pixel, as the weights of what is kept. */
const BESIDE_MAP = 0.5;

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/**
 * Next to a place on the map, on the side where it covers least of what is `kept`. It never covers the place, only
 * leaves the map where it would cover another place there, and the screen where nothing else is possible.
 */
export function besidePlace(
  size: { width: number; height: number },
  place: Box,
  { map, screen }: { map: Box; screen: Box },
  kept: readonly Kept[],
  gap = 4,
): { left: number; top: number } {
  const { width, height } = size;
  const inX = (x: number) => Math.max(map.left, Math.min(x, map.right - width));
  const inY = (y: number) => Math.max(map.top, Math.min(y, map.bottom - height));
  // Along each side: in the middle, at both ends, and past them.
  const xs = [
    (place.left + place.right - width) / 2,
    place.left,
    place.right - width,
    place.left - width / 2,
    place.right - width / 2,
  ].map(inX);
  const ys = [
    (place.top + place.bottom - height) / 2,
    place.top,
    place.bottom - height,
    place.top - height / 2,
    place.bottom - height / 2,
  ].map(inY);
  const spots = [
    ...[place.top - gap - height, place.bottom + gap].flatMap((top) => xs.map((left) => ({ left, top }))),
    ...[place.right + gap, place.left - gap - width].flatMap((left) => ys.map((top) => ({ left, top }))),
  ];
  const badness = ({ left, top }: { left: number; top: number }) => {
    const box = { left, top, right: left + width, bottom: top + height };
    const outside = (frame: Box) => width * height - overlap(box, frame);
    return (
      outside(screen) * 100 +
      outside(map) * BESIDE_MAP +
      kept.reduce((sum, k) => sum + k.weight * overlap(box, k.box), 0)
    );
  };
  return spots.reduce((best, spot) => (badness(spot) < badness(best) - 1 ? spot : best));
}
