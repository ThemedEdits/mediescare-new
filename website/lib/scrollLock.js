'use client';

import { useEffect } from 'react';

let lockCount = 0;

/**
 * Locks background viewport scrolling without detaching document body flow,
 * keeping blurred overlays clean and aligned to the exact viewport edges.
 */
export function useBodyScrollLock(active) {
  useEffect(() => {
    if (!active || typeof window === 'undefined') return undefined;

    if (lockCount === 0) {
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
      // Lock root html vertical scroll without turning body into a separate scrollport,
      // so sticky sidebars remain pinned at the current scroll position while drawers are open.
      document.documentElement.style.overflowY = 'hidden';
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`;
      }
    }
    lockCount += 1;

    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.documentElement.style.overflowY = '';
        document.body.style.paddingRight = '';
      }
    };
  }, [active]);
}
