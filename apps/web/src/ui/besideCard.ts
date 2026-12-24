/** In rem, with the proportions of a printed card. */
const [WIDTH, HEIGHT] = [18, (18 * 749) / 537];
const WIDE = { width: 28, height: (28 * 749) / 1241 };
const GAP = 0.5;

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Where an enlarged card goes: above what it belongs to, or else beside it, and never off the screen. */
export function besideCard(at: Box, screen: { width: number; height: number }, rem: number, isWide = false) {
  const size = isWide ? WIDE : { width: WIDTH, height: HEIGHT };
  const [width, height, gap] = [size.width * rem, size.height * rem, GAP * rem];
  const within = (x: number, size: number, room: number) => Math.max(gap, Math.min(x, room - size - gap));
  if (at.top - gap - height >= gap) {
    const left = within((at.left + at.right - width) / 2, width, screen.width);
    return { left, top: at.top - gap - height, width, height };
  }
  const fitsRight = at.right + gap + width + gap <= screen.width;
  return {
    left: fitsRight ? at.right + gap : Math.max(gap, at.left - gap - width),
    top: within((at.top + at.bottom - height) / 2, height, screen.height),
    width,
    height,
  };
}
