import { useSyncExternalStore } from 'react';

const watch = (media: string) => {
  const query = typeof matchMedia === 'undefined' ? null : matchMedia(media);
  const subscribe = (onChange: () => void) => {
    query?.addEventListener('change', onChange);
    return () => query?.removeEventListener('change', onChange);
  };
  return () => useSyncExternalStore(subscribe, () => query?.matches ?? false);
};

/** Where styles.css changes from tabs below the map to everything on one screen. */
export const useIsPhone = watch('(width < 64rem)');

/** A small laptop, where what is beside the map has to be short. */
export const useIsLow = watch('(height < 50rem)');
