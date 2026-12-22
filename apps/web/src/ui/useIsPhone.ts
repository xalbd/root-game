import { useSyncExternalStore } from 'react';

/** Where styles.css changes from tabs below the map to everything on one screen. */
const query = typeof matchMedia === 'undefined' ? null : matchMedia('(width < 64rem)');

export const useIsPhone = () =>
  useSyncExternalStore(
    (onChange) => {
      query?.addEventListener('change', onChange);
      return () => query?.removeEventListener('change', onChange);
    },
    () => query?.matches ?? false,
  );
