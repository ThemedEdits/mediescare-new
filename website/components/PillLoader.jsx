'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useBodyScrollLock } from '@/lib/scrollLock';

export function BrandWordmark({ size = 'lg' }) {
  const textSize = size === 'sm' ? 'text-2xl' : 'text-3xl sm:text-4xl';
  return (
    <span className={`font-imstory inline-block leading-none select-none ${textSize}`}>
      <span className="text-[#8fc33e]">medies</span>
      <span className="text-[#3da6dd]">care</span>
    </span>
  );
}

/**
 * Tilted MediesCare capsule loader:
 * - mode='once': fills cleanly from empty to full (page transition)
 * - mode='loop': fills continuously loop
 * - mode='cycle': fills -> rotates/flips 180deg -> empties -> repeats (checkout processing)
 */
export function PillLoader({ size = 'md', label = 'MediesCare', loop = true, cycle = false }) {
  const dims =
    size === 'sm'
      ? { w: 22, h: 52, border: 2.5, wrap: 'h-14 w-14' }
      : size === 'lg'
        ? { w: 34, h: 82, border: 3.5, wrap: 'h-24 w-24' }
        : { w: 28, h: 66, border: 3, wrap: 'h-[72px] w-[72px]' };

  const chamberSize = Math.round(dims.h * 1.35);
  const capsuleAnim = cycle ? 'mc-pill-capsule-cycle' : 'rotate-45';
  const gravityClass = cycle ? 'mc-pill-gravity-cycle' : '';
  const liquidAnim = cycle
    ? 'mc-pill-liquid-cycle'
    : loop
      ? 'mc-pill-liquid-loop'
      : 'mc-pill-liquid-once';

  const isBrand = String(label || '').toLowerCase() === 'mediescare';

  return (
    <div className="flex flex-col items-center justify-center gap-3.5 select-none" role="status" aria-live="polite">
      <div className={`relative flex items-center justify-center ${dims.wrap}`}>
        <div
          style={{
            width: dims.w,
            height: dims.h,
            borderWidth: dims.border,
          }}
          className={`relative ${capsuleAnim} rounded-full border-[#8fc33e] bg-white overflow-hidden shadow-xs`}
        >
          {/* Upright gravity-stabilized liquid chamber clipped to capsule */}
          <div
            style={{
              width: chamberSize,
              height: chamberSize,
              ...(cycle ? {} : { transform: 'translate(-50%, -50%) rotate(-45deg)' }),
            }}
            className={`absolute left-1/2 top-1/2 pointer-events-none ${gravityClass}`}
          >
            <div className={`w-full h-full ${liquidAnim}`}>
              <svg
                viewBox="0 0 200 160"
                preserveAspectRatio="none"
                className="mc-pill-wave-slide w-[200%] h-full block"
                aria-hidden="true"
              >
                <path
                  d="M0 20 Q 25 6 50 20 T 100 20 T 150 20 T 200 20 L 200 160 L 0 160 Z"
                  fill="#8fc33e"
                />
              </svg>
            </div>
          </div>

          {/* Center capsule divider band */}
          <div
            style={{ height: dims.border }}
            className="absolute left-0 right-0 top-1/2 -translate-y-1/2 bg-[#8fc33e] z-10 pointer-events-none"
          />

          {/* Sky-blue specular highlight arc */}
          <svg
            viewBox="0 0 40 24"
            className="absolute top-1.5 left-1/2 -translate-x-1/2 w-[56%] h-auto z-20 pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M 6 18 A 14 14 0 0 1 34 18"
              fill="none"
              stroke="#3da6dd"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>

      {label ? (
        isBrand ? (
          <BrandWordmark size={size === 'sm' ? 'sm' : 'lg'} />
        ) : (
          <span className="text-sm font-bold text-slate-800">{label}</span>
        )
      ) : null}
    </div>
  );
}

function PageTransitionWatcher() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() || ''}`;
  const isFirst = useRef(true);
  const navTimerRef = useRef(null);
  const [transitionState, setTransitionState] = useState({ active: false, runId: 0 });

  useBodyScrollLock(transitionState.active);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    const doneTimer = setTimeout(() => {
      setTransitionState((s) => ({ ...s, active: false }));
    }, 180);
    return () => clearTimeout(doneTimer);
  }, [routeKey]);

  useEffect(() => {
    function handleDocumentClick(e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = e.target?.closest?.('a[href]');
      if (!anchor) return;
      const targetAttr = anchor.getAttribute('target');
      if (targetAttr && targetAttr !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      const href = anchor.getAttribute('href') || '';
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('/api/')) {
        return;
      }

      let destUrl;
      try {
        destUrl = new URL(href, window.location.href);
      } catch (_) {
        return;
      }
      if (destUrl.origin !== window.location.origin) return;

      const currentFull = `${window.location.pathname}${window.location.search}`;
      const nextFull = `${destUrl.pathname}${destUrl.search}`;
      if (currentFull === nextFull) return;

      e.preventDefault();
      if (navTimerRef.current) clearTimeout(navTimerRef.current);

      setTransitionState((prev) => ({ active: true, runId: prev.runId + 1 }));
      navTimerRef.current = setTimeout(() => {
        router.push(nextFull);
      }, 1480);
    }

    document.addEventListener('click', handleDocumentClick, true);
    return () => {
      document.removeEventListener('click', handleDocumentClick, true);
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, [router]);

  if (!transitionState.active) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-white/85 backdrop-blur-sm">
      <PillLoader key={transitionState.runId} size="lg" label="MediesCare" loop={false} />
    </div>
  );
}

export function PageTransitionOverlay() {
  return (
    <Suspense fallback={null}>
      <PageTransitionWatcher />
    </Suspense>
  );
}
