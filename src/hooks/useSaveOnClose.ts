// Words typed in a box that saves only when you press Add or click away (a new or open note): if the
// page closes or reloads first, they are saved then, and the browser asks before it closes.

import { useEffect, useRef } from 'react';
import { usePlannerStore } from '../store/usePlannerStore';
import { peekDesktopApp } from '../platform/desktop';

export function useSaveOnClose(unsaved: boolean, save: () => void) {
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    if (!unsaved) return;
    const onClose = (e: Event) => {
      saveRef.current();
      void usePlannerStore.getState().flushPersist(true);
      // Not in the Mac app, where a window that can't ask would just refuse to close
      if (e.type === 'beforeunload' && !peekDesktopApp()) e.preventDefault();
    };
    window.addEventListener('beforeunload', onClose);
    window.addEventListener('pagehide', onClose);
    return () => {
      window.removeEventListener('beforeunload', onClose);
      window.removeEventListener('pagehide', onClose);
    };
  }, [unsaved]);
}
