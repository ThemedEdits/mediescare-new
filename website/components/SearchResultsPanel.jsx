'use client';

import Link from 'next/link';
import { formatRs, getProductSlug } from '@/lib/validate';
import { ChevronRightIcon } from './Icons';
import { PillLoader } from './PillLoader';

export function buildCategorizedMatches(catalogData, rawQuery, maxProducts = 6) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (q.length < 2 || !catalogData) {
    return { categories: [], products: [], manufacturers: [], forms: [] };
  }

  const allProducts = Array.isArray(catalogData.products) ? catalogData.products : [];
  const allCategories = Array.isArray(catalogData.categories) ? catalogData.categories : [];
  const allManufacturers = Array.isArray(catalogData.manufacturers) ? catalogData.manufacturers : [];
  const allForms = Array.isArray(catalogData.forms) ? catalogData.forms : [];

  const categories = allCategories
    .filter((c) => String(c).toLowerCase().includes(q))
    .slice(0, 5);

  const manufacturers = allManufacturers
    .filter((m) => String(m).toLowerCase().includes(q))
    .slice(0, 4);

  const forms = allForms
    .filter((f) => String(f).toLowerCase().includes(q))
    .slice(0, 4);

  const products = allProducts
    .filter((p) =>
      `${p.label || ''} ${p.brandName || ''} ${p.genericName || ''} ${p.sku || ''}`
        .toLowerCase()
        .includes(q)
    )
    .slice(0, maxProducts);

  return { categories, products, manufacturers, forms };
}

export function SearchResultsPanel({
  status,
  query,
  groups,
  onNavigate,
  onSubmitAll,
  mobile = false,
}) {
  const trimmed = query.trim();

  if (trimmed.length < 2) {
    if (!mobile) return null;
    return (
      <div className="py-12 px-4 text-center text-sm text-slate-500">
        Type at least 2 characters, then pause briefly to see matching categories, products, and brands.
      </div>
    );
  }

  if (status === 'waiting' || status === 'loading') {
    return (
      <div className="px-5 py-8 text-center">
        <div className="flex justify-center">
          <PillLoader
            size="sm"
            cycle
            label={status === 'loading' ? `Searching for "${trimmed}"...` : `Searching "${trimmed}"...`}
          />
        </div>
      </div>
    );
  }

  const { categories = [], products = [], manufacturers = [], forms = [] } = groups || {};
  const totalMatches = categories.length + products.length + manufacturers.length + forms.length;

  if (status === 'done' && totalMatches === 0) {
    return (
      <div className="mc-modal-pop px-6 py-8 text-center space-y-3">
        <img
          src="/icons/no-results.png"
          alt=""
          aria-hidden="true"
          className="w-32 sm:w-36 h-auto mx-auto select-none"
        />
        <div className="space-y-1">
          <p className="text-sm sm:text-base font-extrabold text-slate-900">No results found</p>
          <p className="text-xs sm:text-sm text-slate-500 max-w-xs mx-auto">
            Nothing matched &ldquo;{trimmed}&rdquo; in products, categories, or manufacturers.
          </p>
        </div>
      </div>
    );
  }

  if (status !== 'done') return null;

  return (
    <div className={mobile ? 'divide-y divide-slate-100' : 'flex flex-col max-h-[26rem]'}>
      <div className={mobile ? 'divide-y divide-slate-100' : 'flex-1 overflow-y-auto divide-y divide-slate-100'}>
        {categories.length > 0 && (
          <div className="py-2">
            <div className="px-4 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[#3da6dd]">
              Categories ({categories.length})
            </div>
            <div>
              {categories.map((cat) => (
                <Link
                  key={cat}
                  href={`/catalog?category=${encodeURIComponent(cat)}`}
                  onClick={onNavigate}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[#eef8fe]/60 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="rounded bg-[#eef8fe] px-2 py-0.5 text-[10px] font-bold uppercase text-[#2b89ba] shrink-0">
                      Category
                    </span>
                    <span className="truncate text-sm font-bold text-slate-900">{cat}</span>
                  </div>
                  <ChevronRightIcon className="w-4 h-4 text-slate-400 shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        )}

        {products.length > 0 && (
          <div className="py-2">
            <div className="px-4 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[#5d8722]">
              Products ({products.length})
            </div>
            <div className="divide-y divide-slate-50">
              {products.map((p) => (
                <Link
                  key={p.id}
                  href={`/products/${encodeURIComponent(getProductSlug(p))}`}
                  onClick={onNavigate}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-slate-900">{p.label}</div>
                    <div className="truncate text-xs text-slate-500">
                      {[p.genericName, p.form, p.manufacturer].filter(Boolean).join(' • ')}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold text-slate-900">{formatRs(p.mrp)}</div>
                    <div className={`text-[11px] font-semibold ${p.inStock ? 'text-[#8fc33e]' : 'text-rose-600'}`}>
                      {p.inStock ? `In-Stock (${p.availableQty})` : 'Out of Stock'}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {manufacturers.length > 0 && (
          <div className="py-2">
            <div className="px-4 py-1 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
              Brands &amp; Manufacturers ({manufacturers.length})
            </div>
            <div>
              {manufacturers.map((m) => (
                <Link
                  key={m}
                  href={`/catalog?manufacturer=${encodeURIComponent(m)}`}
                  onClick={onNavigate}
                  className="flex items-center justify-between gap-3 px-4 py-2 hover:bg-slate-50 transition-colors"
                >
                  <span className="truncate text-sm font-semibold text-slate-800">{m}</span>
                  <ChevronRightIcon className="w-4 h-4 text-slate-400 shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        )}

        {forms.length > 0 && (
          <div className="py-2">
            <div className="px-4 py-1 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
              Dosage Forms ({forms.length})
            </div>
            <div className="flex flex-wrap gap-2 px-4 py-2">
              {forms.map((f) => (
                <Link
                  key={f}
                  href={`/catalog?form=${encodeURIComponent(f)}`}
                  onClick={onNavigate}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:border-[#3da6dd] hover:text-[#3da6dd] transition-colors"
                >
                  {f}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {onSubmitAll ? (
        <button
          type="button"
          onClick={onSubmitAll}
          className="block w-full border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-center text-xs font-bold text-[#3da6dd] hover:bg-slate-100 shrink-0"
        >
          See all results for &ldquo;{trimmed}&rdquo;
        </button>
      ) : null}
    </div>
  );
}
