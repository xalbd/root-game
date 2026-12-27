interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const GAP = 8;

/** Where a note about something small goes: above it, or below where there is no room, and never off the screen. */
export function besideThing(at: Box, screen: { width: number; height: number }, size: Size) {
  const middle = (at.left + at.right - size.width) / 2;
  const left = Math.max(GAP, Math.min(middle, screen.width - size.width - GAP));
  const above = at.top - GAP - size.height;
  if (above >= GAP) return { left, top: above };
  return { left, top: Math.min(at.bottom + GAP, screen.height - size.height - GAP) };
}
interface Size {
  width: number;
  height: number;
}
