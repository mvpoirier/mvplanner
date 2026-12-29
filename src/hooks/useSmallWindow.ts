// A window too narrow for the two binder pages (or 200% zoom on a laptop): the Flat Grid shows instead.

import { useSyncExternalStore } from 'react';

const QUERY = '(max-width: 799px)';
const mq = () => (typeof window === 'undefined' ? null : window.matchMedia?.(QUERY));

export function useSmallWindow(): boolean {
  return useSyncExternalStore(
    (fn) => {
      const m = mq();
      m?.addEventListener('change', fn);
      return () => m?.removeEventListener('change', fn);
    },
    () => !!mq()?.matches,
    () => false,
  );
}
