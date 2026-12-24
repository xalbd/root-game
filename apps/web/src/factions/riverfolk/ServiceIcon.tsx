import type { Service } from '@root/engine';
import { CardIcon } from '../../ui/icons.tsx';
import { BOAT, SWORDS } from './icons.ts';

/** Say which service it is in text beside it. */
export const ServiceIcon = ({ service }: { service: Service }) =>
  service === 'card' ? (
    <CardIcon className="h-4" />
  ) : (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
      <path d={service === 'boats' ? BOAT : SWORDS} fill="var(--color-ink)" />
    </svg>
  );
