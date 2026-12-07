'use client';

import { useEffect, useRef, useState } from 'react';

const callbacks = new WeakMap();
let sharedObserver = null;

function getObserver() {
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return null;
  if (sharedObserver) return sharedObserver;

  sharedObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const cb = callbacks.get(entry.target);
        if (cb) {
          cb();
          callbacks.delete(entry.target);
        }
        sharedObserver.unobserve(entry.target);
      }
    },
    {
      threshold: 0.18,
      rootMargin: '0px 0px -40px 0px',
    }
  );
  return sharedObserver;
}

export function Reveal({ children, delay = 0, className = '' }) {
  const ref = useRef(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const obs = getObserver();
    if (!obs) {
      setRevealed(true);
      return undefined;
    }

    callbacks.set(el, () => setRevealed(true));
    obs.observe(el);

    return () => {
      callbacks.delete(el);
      obs.unobserve(el);
    };
  }, []);

  return (
    <div
      ref={ref}
      data-revealed={revealed ? 'true' : 'false'}
      style={delay > 0 ? { transitionDelay: `${delay}ms` } : undefined}
      className={`mc-reveal ${className}`}
    >
      {children}
    </div>
  );
}
