export function ProductCardSkeleton() {
  return (
    <div
      className="flex flex-col rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm"
      aria-hidden="true"
    >
      {/* Inner image box mirroring ProductCard with subtle official logo watermark */}
      <div className="relative mb-3 flex h-44 items-center justify-center rounded-xl border border-slate-200/90 bg-white p-4 overflow-hidden">
        <div className="mc-skeleton absolute top-2.5 right-2.5 h-5 w-14 rounded-full" />
        <img
          src="/assets/mediescare-logo.svg"
          alt=""
          className="h-14 w-auto object-contain opacity-25 animate-pulse"
        />
      </div>

      {/* Category */}
      <div className="mc-skeleton mb-1.5 h-3.5 w-20 rounded" />

      {/* Product Name */}
      <div className="mc-skeleton mb-2 h-5 w-4/5 rounded" />

      {/* Dot separated metadata row */}
      <div className="mb-2.5 flex items-center gap-2">
        <div className="mc-skeleton h-3 w-16 rounded" />
        <span className="text-slate-200">&bull;</span>
        <div className="mc-skeleton h-3 w-12 rounded" />
        <span className="text-slate-200">&bull;</span>
        <div className="mc-skeleton h-3 w-10 rounded" />
      </div>

      {/* Stock Count */}
      <div className="mc-skeleton mb-2.5 h-3.5 w-24 rounded" />

      {/* Price row */}
      <div className="mb-3 flex items-baseline gap-2">
        <div className="mc-skeleton h-6 w-24 rounded" />
        <div className="mc-skeleton h-3.5 w-14 rounded" />
      </div>

      {/* Add to cart button skeleton */}
      <div className="mc-skeleton mt-auto h-10 w-full rounded-[10px]" />
    </div>
  );
}
