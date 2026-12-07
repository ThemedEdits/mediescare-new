'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from './CartContext';
import ProductCard from './ProductCard';
import AddToCartButton from './AddToCartButton';
import { CustomAlert } from './ui/CustomControls';
import { formatRs } from '@/lib/validate';
import { MinusIcon, NoSubstituteIcon, PlusIcon, UploadRxIcon } from './Icons';
import { Reveal } from './Reveal';

export default function ProductDetailView({ product, substitutes }) {
  const router = useRouter();
  const { addItem } = useCart();
  const units = product.units?.length ? product.units : [
    { id: `${product.id}-default`, name: product.packUnit, factor: product.packSize || 1, price: product.mrp },
  ];
  const [selectedUnitId, setSelectedUnitId] = useState(units[0].id);
  const [qty, setQty] = useState(1);

  const selectedUnit = units.find((u) => u.id === selectedUnitId) || units[0];
  const unitNetPrice = product.discountPercent > 0
    ? Math.round(selectedUnit.price * (1 - product.discountPercent / 100))
    : selectedUnit.price;

  const maxOrderableForUnit = product.inStock
    ? Math.max(0, Math.floor(product.availableQty / Math.max(1, selectedUnit.factor || 1)))
    : 0;
  const canOrderThisUnit = product.inStock && maxOrderableForUnit >= 1;

  function handleBuyNow() {
    if (!canOrderThisUnit) return;
    addItem(product, selectedUnit, qty);
    router.push('/checkout');
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-10">
      <nav className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
        <Link href="/" className="hover:text-[#3da6dd]">Home</Link>
        <span>/</span>
        <Link href={`/catalog?category=${encodeURIComponent(product.category)}`} className="hover:text-[#3da6dd]">{product.category}</Link>
        <span>/</span>
        <span className="font-semibold text-slate-800">{product.label}</span>
      </nav>

      {product.rxRequired && (
        <CustomAlert variant="warning" title="Prescription Mandatory (Rx Required)">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <span>
              A valid doctor prescription is required before dispatch. Log in or sign up to attach it on checkout or upload directly.
            </span>
            <Link
              href="/prescription"
              className="inline-flex items-center gap-1.5 rounded-md bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 shrink-0 w-fit"
            >
              <UploadRxIcon className="w-4 h-4" />
              Upload Rx
            </Link>
          </div>
        </CustomAlert>
      )}

      <div className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Product Image Box */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-8 flex flex-col items-center justify-center min-h-[320px] relative shadow-xs">
          {product.discountPercent > 0 && (
            <span className="absolute top-4 right-4 rounded-full bg-[#8fc33e] px-3 py-0.5 text-xs font-bold text-white">
              {product.discountPercent}% OFF
            </span>
          )}
          {product.image ? (
            <img src={product.image} alt={product.label} className="max-h-72 object-contain" />
          ) : (
            <div className="flex flex-col items-center gap-4">
              <img src="/assets/mediescare-logo.svg" alt={product.label} className="h-28 w-auto object-contain" />
              <span className="text-xs font-semibold text-slate-400">
                {[product.form, product.manufacturer].filter(Boolean).join(' • ')}
              </span>
            </div>
          )}
        </div>

        {/* Purchase & Specification Panel */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-2 border-b border-slate-100 pb-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="text-[#8fc33e]">{product.category}</span>
              <span className="text-slate-300">&bull;</span>
              <span className={product.inStock ? 'text-[#8fc33e]' : 'text-rose-600'}>
                {product.inStock ? `In-Stock (${product.availableQty})` : 'Out of Stock'}
              </span>
              {product.coldChain && (
                <>
                  <span className="text-slate-300">&bull;</span>
                  <span className="text-[#3da6dd]">Cold-Chain 2-8°C</span>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{product.label}</h1>
            <p className="text-sm text-slate-600">
              Generic Formula: <span className="font-semibold text-slate-900">{product.genericName || 'Not specified'}</span>
            </p>
          </div>

          {/* Pricing & Actions */}
          <div className="space-y-4">
            <div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-3xl font-extrabold text-slate-900">{formatRs(unitNetPrice)}</span>
                {product.discountPercent > 0 && (
                  <span className="text-base text-slate-400 line-through">{formatRs(selectedUnit.price)}</span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Per {selectedUnit.name} &bull; {formatRs(product.perUnitPrice)} per {product.baseUnit}
              </p>
            </div>

            {units.length > 1 && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">Packaging Unit</label>
                <div className="flex flex-wrap gap-2">
                  {units.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => { setSelectedUnitId(u.id); setQty(1); }}
                      className={`rounded-md border px-3.5 py-2 text-xs font-bold transition-colors ${
                        u.id === selectedUnit.id
                          ? 'border-[#3da6dd] bg-[#3da6dd] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-[#3da6dd]'
                      }`}
                    >
                      {u.name} ({formatRs(u.price)})
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="inline-flex items-center rounded-md border border-slate-200 bg-white">
                <button
                  type="button"
                  onClick={() => setQty(Math.max(1, qty - 1))}
                  className="p-2.5 text-slate-600 hover:bg-slate-50 rounded-l-md"
                  aria-label="Decrease quantity"
                >
                  <MinusIcon className="w-4 h-4" />
                </button>
                <span className="min-w-[2.75rem] text-center text-sm font-bold text-slate-900">{qty}</span>
                <button
                  type="button"
                  disabled={!canOrderThisUnit || qty >= maxOrderableForUnit}
                  onClick={() => setQty(Math.min(maxOrderableForUnit || 1, qty + 1))}
                  className="p-2.5 text-slate-600 hover:bg-slate-50 rounded-r-md disabled:opacity-40"
                  aria-label="Increase quantity"
                >
                  <PlusIcon className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 min-w-[260px] grid grid-cols-2 gap-2.5">
                <AddToCartButton
                  disabled={!canOrderThisUnit}
                  label={`Add to cart`}
                  disabledLabel={
                    !product.inStock
                      ? 'Out of stock'
                      : `Select smaller unit`
                  }
                  onAdd={() => addItem(product, selectedUnit, qty)}
                />

                <button
                  type="button"
                  disabled={!canOrderThisUnit}
                  onClick={handleBuyNow}
                  className="w-full rounded-md border border-[#3da6dd] bg-white px-4 py-2 text-sm font-bold text-[#3da6dd] hover:bg-[#3da6dd] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Buy Now
                </button>
              </div>
            </div>
          </div>

          {/* Product Details */}
          <div className="border-t border-slate-100 pt-5">
            <h3 className="text-xs font-bold uppercase text-slate-500 mb-3">Product Specifications</h3>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-xs">
              <div><dt className="text-slate-400">SKU</dt><dd className="font-semibold text-slate-800">{product.sku}</dd></div>
              <div><dt className="text-slate-400">Dosage Form</dt><dd className="font-semibold text-slate-800">{product.form}</dd></div>
              <div><dt className="text-slate-400">Manufacturer</dt><dd className="font-semibold text-slate-800">{product.manufacturer}</dd></div>
              <div><dt className="text-slate-400">Pack Size</dt><dd className="font-semibold text-slate-800">{product.packSize} {product.baseUnit}(s) / {product.packUnit}</dd></div>
              {product.drugClass && <div><dt className="text-slate-400">Drug Class</dt><dd className="font-semibold text-slate-800">{product.drugClass}</dd></div>}
              {product.drapRegNo && <div><dt className="text-slate-400">DRAP Reg #</dt><dd className="font-semibold text-slate-800">{product.drapRegNo}</dd></div>}
              {product.storage && <div><dt className="text-slate-400">Storage</dt><dd className="font-semibold text-slate-800">{product.storage}</dd></div>}
            </dl>
          </div>

          {/* Usage & Precautions */}
          <div className="grid gap-4 sm:grid-cols-2 border-t border-slate-100 pt-5">
            <div className="space-y-1">
              <h3 className="text-xs font-bold uppercase text-slate-700">Usage Instructions</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {product.usageInstructions || product.description || 'Use strictly as directed by your physician or Mediescare pharmacist.'}
              </p>
            </div>
            <div className="space-y-1">
              <h3 className="text-xs font-bold uppercase text-slate-700">Precautions &amp; Warnings</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {product.precautions || 'Store safely out of reach of children. Consult our pharmacist for interactions.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Related Substitute Medicines */}
      <Reveal>
        <section className="space-y-5">
          <div className="border-b border-slate-200/80 pb-3">
            <span className="inline-block text-xs font-extrabold uppercase text-[#8fc33e] mb-1">
              Similar Alternatives
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">Substitute &amp; Equivalent Salt Brands</h2>
            <p className="text-sm text-slate-600 mt-1">
              Alternative brands containing {product.genericName || 'a matching formula'}.
            </p>
          </div>
          {substitutes && substitutes.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {substitutes.map((s, idx) => (
                <Reveal key={s.id} delay={(idx % 4) * 50}>
                  <ProductCard product={s} />
                </Reveal>
              ))}
            </div>
          ) : (
          <div className="flex flex-col sm:flex-row items-center gap-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-xs text-center sm:text-left">
            <NoSubstituteIcon className="w-14 h-14 shrink-0" />
            <div className="flex-1 min-w-0 space-y-1">
              <h3 className="text-base font-extrabold text-slate-900">
                No Substitute Brands Available Right Now
              </h3>
              <p className="text-sm text-slate-500 leading-relaxed max-w-2xl">
                No alternative brands containing {product.genericName ? <strong>{product.genericName}</strong> : 'this exact formula'} are currently listed. Share your prescription with our pharmacist team for safe guidance.
              </p>
            </div>
            <div className="flex flex-wrap justify-center sm:justify-end gap-2.5 shrink-0">
              <Link
                href="/prescription"
                className="rounded-lg bg-[#3da6dd] px-4 py-2 text-xs font-bold text-white hover:bg-[#2c93c9] transition-colors"
              >
                Upload Prescription
              </Link>
              <Link
                href="/contact"
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:border-[#3da6dd] hover:text-[#3da6dd] transition-colors"
              >
                Ask Pharmacist
              </Link>
            </div>
          </div>
        )}
        </section>
      </Reveal>
    </div>
  );
}
