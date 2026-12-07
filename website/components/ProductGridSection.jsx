'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import ProductCard from './ProductCard';
import { ProductCardSkeleton } from './ProductCardSkeleton';
import { ChevronRightIcon } from './Icons';
import { Reveal } from './Reveal';

const MIN_SKELETON_MS = 3000;

export default function ProductGridSection({
  eyebrow = '',
  title,
  subtitle = '',
  products = [],
  viewAllHref = '/catalog',
  emptyHeading = 'Catalog Updating Soon',
  emptyMessage = 'Fresh medicines and health products are being added. Please check back shortly or upload your prescription directly.',
}) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setReady(true);
    }, MIN_SKELETON_MS);
    return () => clearTimeout(timer);
  }, []);

  const skeletonCount = products.length > 0 ? Math.min(products.length, 8) : 4;

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-6">
      <Reveal>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200/80 pb-4">
          <div>
            {eyebrow ? (
              <span className="inline-block text-xs font-extrabold uppercase text-[#8fc33e] mb-1">
                {eyebrow}
              </span>
            ) : null}
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{title}</h2>
            {subtitle ? <p className="text-sm sm:text-base text-slate-600 mt-1">{subtitle}</p> : null}
          </div>
          {viewAllHref && products.length > 0 && (
            <Link href={viewAllHref} className="inline-flex items-center gap-1 text-sm font-bold text-[#3da6dd] hover:text-[#2a8cc0] transition-colors shrink-0">
              <span>See all</span>
              <ChevronRightIcon className="w-4 h-4" />
            </Link>
          )}
        </div>
      </Reveal>

      {!ready ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: skeletonCount }).map((_, idx) => (
            <ProductCardSkeleton key={idx} />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-2 shadow-xs">
          <h3 className="text-base font-bold text-slate-900">{emptyHeading}</h3>
          <p className="text-sm text-slate-500 max-w-xl mx-auto">{emptyMessage}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product, idx) => (
            <Reveal key={product.id} delay={(idx % 4) * 55} className="h-full">
              <ProductCard product={product} />
            </Reveal>
          ))}
        </div>
      )}
    </section>
  );
}
