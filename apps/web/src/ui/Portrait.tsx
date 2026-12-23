import type { FactionId } from '@root/engine';
import { portraitArt } from '../lib/art.ts';

/** One of Leder's animals of a faction. Their sizes differ, so they stand on the same ground and fill the same box. */
export const Portrait = ({ faction, className }: { faction: FactionId; className: string }) => (
  <img
    src={portraitArt(faction)}
    alt=""
    draggable={false}
    onError={(e) => {
      e.currentTarget.hidden = true;
    }}
    className={`object-contain object-bottom ${className}`}
  />
);
