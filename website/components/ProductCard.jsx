'use client';

import Link from 'next/link';
import { useCart } from './CartContext';
import { formatRs, getProductSlug } from '@/lib/validate';
import AddToCartButton from './AddToCartButton';
import { RxSymbolIcon } from './Icons';

export default function ProductCard({ product }) {
  const { addItem } = useCart();
  const productHref = `/products/${encodeURIComponent(getProductSlug(product))}`;

  const defaultUnit = product.units?.[0] || {
    id: `${product.id}-default`,
    name: product.packUnit || 'Pack',
    factor: product.packSize || 1,
    price: product.mrp,
  };

  const hasDiscount = Number(product.discountPercent) > 0;
  const originalPrice = Number(defaultUnit.price || product.mrp || 0);
  const netPrice = hasDiscount
    ? Math.round(originalPrice * (1 - Number(product.discountPercent) / 100))
    : originalPrice;

  const detailLine = [product.genericName, product.strength, product.form]
    .filter((v) => v && String(v).trim().length > 0)
    .join('  •  ');

  return (
    <article className="mc-neu-card mc-neu-card-hover group flex h-full flex-col rounded-2xl p-3.5">
      {/* Inner Visual Box + Optional Discount Element */}
      <Link
        href={productHref}
        className="relative mb-3 flex h-44 items-center justify-center rounded-xl bg-white/90 p-4 overflow-hidden"
      >
        {/* Top-left Rx Badge: ONLY shown when rxRequired is true */}
        {product.rxRequired && (
          <span
            title="Prescription Required (Rx)"
            aria-label="Prescription Required"
            className="absolute top-2.5 left-2.5 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] border-[#8fc33e] text-[#8fc33e]"
          >
            <RxSymbolIcon className="w-3.5 h-3.5" />
          </span>
        )}

        {/* 1. Discount Element: ONLY shown when discountPercent > 0 */}
        {hasDiscount && (
          <span className="absolute top-2.5 right-2.5 z-10 rounded-full bg-[#8fc33e] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
            {product.discountPercent}% OFF
          </span>
        )}

        {product.image ? (
          <img
            src={product.image}
            alt={product.label}
            className="max-h-36 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <img
            src="/assets/mediescare-logo.svg"
            alt={product.label}
            className="h-20 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
          />
        )}
      </Link>

      {/* 2. Category / Genre */}
      <p className="text-[13px] font-bold text-[#8fc33e] truncate mb-0.5">
        {product.category || 'Medicine'}
      </p>

      {/* 3. Product Name */}
      <Link href={productHref} className="block mb-1">
        <h3 className="min-h-[2.75rem] text-[17px] font-extrabold text-slate-900 leading-snug line-clamp-2 group-hover:text-[#3da6dd] transition-colors">
          {product.label}
        </h3>
      </Link>

      {/* 4. Additional Details separated by dots */}
      <p className="text-xs text-slate-500 truncate mb-2.5 min-h-[16px]">
        {detailLine || product.manufacturer || 'Standard Formulation'}
      </p>

      {/* 5. Stock Count */}
      <p className={`text-xs font-bold mb-1.5 ${product.inStock ? 'text-[#8fc33e]' : 'text-rose-600'}`}>
        {product.inStock ? `In-Stock (${product.availableQty})` : 'Out of Stock (0)'}
      </p>

      {/* 6. Prominent Price Tag */}
      <div className="mb-3 flex flex-wrap items-baseline gap-2">
        <span className="text-2xl font-extrabold text-slate-900">
          {formatRs(netPrice)}
        </span>
        {hasDiscount && (
          <span className="text-sm font-bold text-slate-400 line-through">
            {formatRs(originalPrice)}
          </span>
        )}
      </div>

      {/* 7. Animated Add to Cart Button */}
      <div className="mt-auto">
        <AddToCartButton
          disabled={!product.inStock}
          onAdd={() => addItem(product, defaultUnit, 1)}
        />
      </div>
    </article>
  );
}
