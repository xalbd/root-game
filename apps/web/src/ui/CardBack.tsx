import { cardBackArt } from '../lib/art.ts';

/** Its white edge is part of the picture. */
export const CardBack = ({ className }: { className: string }) => (
  <img src={cardBackArt} alt="" className={`block bg-white object-cover ${className}`} />
);
