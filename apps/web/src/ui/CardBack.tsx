import { cardBackArt, frogBackArt } from '../lib/art.ts';

/** Its white edge is part of the picture. */
export const CardBack = ({ className, isFrog = false }: { className: string; isFrog?: boolean }) => (
  <img
    src={isFrog ? frogBackArt : cardBackArt}
    alt=""
    className={`block bg-white object-cover ${className}`}
  />
);
