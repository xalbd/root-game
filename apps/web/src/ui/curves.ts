export interface Point {
  x: number;
  y: number;
}

const STEPS = 20;
/** A smooth curve through all points (Catmull-Rom). */
export function smooth(points: Point[]): Point[] {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))] as Point;
  const along = (i: number, t: number, axis: 'x' | 'y') => {
    const [p0, p1, p2, p3] = [at(i - 1)[axis], at(i)[axis], at(i + 1)[axis], at(i + 2)[axis]];
    const bend = (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2 + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3;
    return p1 + ((p2 - p0) * t + bend) / 2;
  };
  return Array.from({ length: (points.length - 1) * STEPS + 1 }, (_, n) => {
    const [i, t] = [Math.floor(n / STEPS), (n % STEPS) / STEPS];
    return { x: along(i, t, 'x'), y: along(i, t, 'y') };
  });
}

/** A line at some distance to the right of another one, which may change along the way. */
export function beside(points: Point[], distance: (along: number) => number): Point[] {
  let along = 0;
  return points.map((p, i) => {
    const [before, after] = [points[i - 1] ?? p, points[i + 1] ?? p];
    along += Math.hypot(p.x - before.x, p.y - before.y);
    const [dx, dy] = [after.x - before.x, after.y - before.y];
    const d = distance(along) / (Math.hypot(dx, dy) || 1);
    return { x: p.x - dy * d, y: p.y + dx * d };
  });
}

/** A line through these points, as SVG has it. */
export const line = (points: Point[]) =>
  `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`;
