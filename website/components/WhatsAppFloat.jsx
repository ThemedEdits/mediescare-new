'use client';

import { useEffect, useState } from 'react';
import { WhatsappIcon } from './Icons';

export default function WhatsAppFloat() {
  const [showTop, setShowTop] = useState(false);
  const num = '923333975565';
  const href = `https://wa.me/${num}?text=${encodeURIComponent('Hello MediesCare Pharmacy, I need assistance with medicines / an order.')}`;

  useEffect(() => {
    function onScroll() {
      setShowTop(window.scrollY > 300);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="fixed bottom-14 right-4 sm:bottom-5 sm:right-5 z-30 flex items-center gap-2.5">
      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Back to top"
        title="Back to top"
        className={`flex items-center justify-center rounded-full bg-[#8fc33e] text-white shadow-lg shadow-emerald-950/15 hover:bg-[#7eb031] hover:scale-105 active:scale-95 transition-all duration-300 ease-out focus:outline-none overflow-hidden ${
          showTop
            ? 'h-11 w-11 opacity-100 scale-100 pointer-events-auto'
            : 'h-11 w-0 opacity-0 scale-75 pointer-events-none'
        }`}
      >
        <svg viewBox="0 0 24 24" className="icon-stroke w-5 h-5 shrink-0" aria-hidden="true">
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      </button>

      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        aria-label="Whatsapp Us"
        className="group inline-flex items-center gap-2 rounded-full bg-[#25D366] text-white p-3 sm:px-4 sm:py-3 shadow-lg shadow-emerald-900/20 hover:bg-[#1ebe5d] hover:scale-[1.03] active:scale-[0.98] transition-all focus:outline-none"
      >
        <WhatsappIcon className="w-6 h-6 shrink-0" />
        <span className="hidden sm:inline text-xs font-bold">Whatsapp Us</span>
      </a>
    </div>
  );
}
