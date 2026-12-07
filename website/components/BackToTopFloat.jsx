'use client';

function SparkStar({ className = '' }) {
  return (
    <svg viewBox="0 0 16 16" className={`pointer-events-none absolute w-3 h-3 ${className}`} fill="currentColor" aria-hidden="true">
      <path d="M8 0L9.8 6.2L16 8L9.8 9.8L8 16L6.2 9.8L0 8L6.2 6.2L8 0Z" />
    </svg>
  );
}

export default function BackToTopFloat() {
  return (
    <div className="fixed bottom-3.5 sm:bottom-5 left-1/2 -translate-x-1/2 z-30">
      <a
        href="https://themededits.vercel.app/"
        target="_blank"
        rel="noreferrer"
        className="group relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#3da6dd]/25 bg-white/95 px-3 py-1.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-medium text-slate-600 shadow-md hover:border-[#3da6dd]/60 hover:shadow-lg transition-all"
      >
        <SparkStar className="mc-sparkle-1 -top-1.5 left-3 text-[#3da6dd]" />
        <SparkStar className="mc-sparkle-2 -top-2 right-5 text-[#8fc33e]" />
        <SparkStar className="mc-sparkle-3 -bottom-1.5 left-10 text-[#8fc33e]" />
        <SparkStar className="mc-sparkle-4 -bottom-1.5 right-3 text-[#3da6dd]" />
        <span>
          Designed &amp; Developed by{' '}
          <strong className="font-bold text-[#3da6dd] group-hover:text-[#2a8cc0]">
            Themed Edits
          </strong>
        </span>
      </a>
    </div>
  );
}
