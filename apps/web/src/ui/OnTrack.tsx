/** How many of a track's pieces are on the map. */
export const OnTrack = ({ placed, total }: { placed: number; total: number }) => (
  <span className="text-xs whitespace-nowrap tabular-nums">
    <strong className="text-sm leading-5">{placed}</strong> of {total}
  </span>
);
