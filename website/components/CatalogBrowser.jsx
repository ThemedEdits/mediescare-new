'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useRouter } from 'next/navigation';
import { useBodyScrollLock } from '@/lib/scrollLock';
import ProductCard from './ProductCard';
import { ProductCardSkeleton } from './ProductCardSkeleton';
import { CustomCheckbox, CustomSelect } from './ui/CustomControls';
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, FilterIcon, SearchIcon } from './Icons';
import { Reveal } from './Reveal';

const MIN_SKELETON_MS = 3000;

function getPageSizeChoices(cols) {
  if (cols === 3) return [12, 15, 18, 24, 36];
  if (cols === 2) return [12, 16, 20, 24, 32];
  return [12, 15, 18, 24, 30];
}

function buildPageTokens(current, total) {
  if (total <= 9) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const tokens = [];
  const windowStart = Math.max(2, Math.min(current - 2, total - 6));
  const windowEnd = Math.min(total - 1, Math.max(current + 2, 7));

  tokens.push(1);
  if (windowStart > 2) tokens.push('ellipsis-left');
  for (let i = windowStart; i <= windowEnd; i++) tokens.push(i);
  if (windowEnd < total - 1) tokens.push('ellipsis-right');
  tokens.push(total);
  return tokens;
}

export default function CatalogBrowser({ initialCatalog }) {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [form, setForm] = useState(searchParams.get('form') || 'all');
  const [manufacturer, setManufacturer] = useState(searchParams.get('manufacturer') || 'all');
  const [rx, setRx] = useState(searchParams.get('rx') || 'all');
  const [inStockOnly, setInStockOnly] = useState(searchParams.get('inStock') === 'true');
  const [featuredOnly, setFeaturedOnly] = useState(searchParams.get('featured') === 'true');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('relevance');
  const [cols, setCols] = useState(3);
  const [pageSize, setPageSize] = useState(12);
  const [page, setPage] = useState(1);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [cardsReady, setCardsReady] = useState(false);
  const [mounted, setMounted] = useState(false);
  const gridTopRef = useRef(null);

  useBodyScrollLock(showMobileFilters);

  useEffect(() => {
    setMounted(true);
    const timer = setTimeout(() => setCardsReady(true), MIN_SKELETON_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    function syncCols() {
      const w = window.innerWidth;
      const nextCols = w >= 1280 ? 3 : w >= 640 ? 2 : 1;
      setCols(nextCols);
      const validChoices = getPageSizeChoices(nextCols);
      setPageSize((prev) => (validChoices.includes(prev) ? prev : 12));
    }
    syncCols();
    window.addEventListener('resize', syncCols);
    return () => window.removeEventListener('resize', syncCols);
  }, []);

  useEffect(() => {
    setQ(searchParams.get('q') || '');
    setCategory(searchParams.get('category') || 'all');
    setForm(searchParams.get('form') || 'all');
    setManufacturer(searchParams.get('manufacturer') || 'all');
    setRx(searchParams.get('rx') || 'all');
    setInStockOnly(searchParams.get('inStock') === 'true');
    setFeaturedOnly(searchParams.get('featured') === 'true');
  }, [searchParams]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const minPaisa = minPrice !== '' && !Number.isNaN(Number(minPrice)) ? Number(minPrice) * 100 : null;
    const maxPaisa = maxPrice !== '' && !Number.isNaN(Number(maxPrice)) ? Number(maxPrice) * 100 : null;

    let list = (initialCatalog.products || []).filter((p) => {
      if (query) {
        const hit = p.brandName.toLowerCase().includes(query)
          || (p.genericName && p.genericName.toLowerCase().includes(query))
          || (p.category && p.category.toLowerCase().includes(query))
          || (p.manufacturer && p.manufacturer.toLowerCase().includes(query))
          || (p.sku && p.sku.toLowerCase().includes(query));
        if (!hit) return false;
      }
      if (category !== 'all' && p.category !== category) return false;
      if (form !== 'all' && p.form !== form) return false;
      if (manufacturer !== 'all' && p.manufacturer !== manufacturer) return false;
      if (rx === 'rx' && !p.rxRequired) return false;
      if (rx === 'otc' && p.rxRequired) return false;
      if (inStockOnly && !p.inStock) return false;
      if (featuredOnly && !p.featured) return false;
      if (minPaisa !== null && p.mrp < minPaisa) return false;
      if (maxPaisa !== null && p.mrp > maxPaisa) return false;
      return true;
    });

    if (sort === 'price_asc') list = [...list].sort((a, b) => a.mrp - b.mrp);
    else if (sort === 'price_desc') list = [...list].sort((a, b) => b.mrp - a.mrp);
    else if (sort === 'name') list = [...list].sort((a, b) => a.brandName.localeCompare(b.brandName));
    else list = [...list].sort((a, b) => Number(b.inStock) - Number(a.inStock) || Number(b.featured) - Number(a.featured));

    return list;
  }, [initialCatalog.products, q, category, form, manufacturer, rx, inStockOnly, featuredOnly, minPrice, maxPrice, sort]);

  useEffect(() => {
    setPage(1);
  }, [q, category, form, manufacturer, rx, inStockOnly, featuredOnly, minPrice, maxPrice, sort, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const pageSizeOptions = useMemo(
    () => getPageSizeChoices(cols).map((n) => ({ value: String(n), label: `Show ${n} per page` })),
    [cols]
  );

  function goToPage(nextPage) {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setPage(clamped);
    if (gridTopRef.current) {
      gridTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function resetAll() {
    setQ('');
    setCategory('all');
    setForm('all');
    setManufacturer('all');
    setRx('all');
    setInStockOnly(false);
    setFeaturedOnly(false);
    setMinPrice('');
    setMaxPrice('');
    setSort('relevance');
    router.replace('/catalog');
  }

  const categoryOptions = [
    { value: 'all', label: 'All Categories' },
    ...(initialCatalog.categories || []).map((c) => ({ value: c.name || c, label: c.name || c })),
  ];
  const formOptions = [
    { value: 'all', label: 'All Dosage Forms' },
    ...(initialCatalog.forms || []).map((f) => ({ value: f, label: f })),
  ];
  const manufacturerOptions = [
    { value: 'all', label: 'All Manufacturers' },
    ...(initialCatalog.manufacturers || []).map((m) => ({ value: m, label: m })),
  ];
  const sortOptions = [
    { value: 'relevance', label: 'Sort: Availability & Featured' },
    { value: 'price_asc', label: 'Price: Low to High' },
    { value: 'price_desc', label: 'Price: High to Low' },
    { value: 'name', label: 'Name: A to Z' },
  ];

  const activeChips = [
    q.trim() ? { key: 'q', label: `Search: "${q.trim()}"`, clear: () => setQ('') } : null,
    category !== 'all' ? { key: 'category', label: `Category: ${category}`, clear: () => setCategory('all') } : null,
    form !== 'all' ? { key: 'form', label: `Form: ${form}`, clear: () => setForm('all') } : null,
    manufacturer !== 'all' ? { key: 'manufacturer', label: `Brand: ${manufacturer}`, clear: () => setManufacturer('all') } : null,
    rx !== 'all' ? { key: 'rx', label: rx === 'rx' ? 'Rx Only' : 'OTC Only', clear: () => setRx('all') } : null,
    minPrice !== '' || maxPrice !== ''
      ? {
          key: 'price',
          label: `Price: Rs ${minPrice || 0} – ${maxPrice || 'Any'}`,
          clear: () => { setMinPrice(''); setMaxPrice(''); },
        }
      : null,
    inStockOnly ? { key: 'inStock', label: 'In-Stock Only', clear: () => setInStockOnly(false) } : null,
    featuredOnly ? { key: 'featured', label: 'Featured Only', clear: () => setFeaturedOnly(false) } : null,
  ].filter(Boolean);

  const activeFilterCount = activeChips.length;

  function renderFilterFields(prefix = 'desk') {
    return (
      <div className="divide-y divide-slate-100 space-y-4">
        {/* Search */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Search Medicine or Salt</label>
          <div className="relative">
            <SearchIcon className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Panadol, Paracetamol..."
              className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-[#3da6dd] focus:outline-none"
            />
          </div>
        </div>

        {/* Classification */}
        <div className="pt-4 space-y-3.5">
          <CustomSelect
            label="Category"
            value={category}
            onChange={setCategory}
            options={categoryOptions}
          />
          <CustomSelect
            label="Dosage Form"
            value={form}
            onChange={setForm}
            options={formOptions}
          />
          <CustomSelect
            label="Brand / Manufacturer"
            value={manufacturer}
            onChange={setManufacturer}
            options={manufacturerOptions}
          />
        </div>

        {/* Prescription Type */}
        <div className="pt-4">
          <label className="block text-xs font-bold text-slate-700 mb-2">Prescription Requirement</label>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { val: 'all', label: 'All' },
              { val: 'otc', label: 'OTC' },
              { val: 'rx', label: 'Rx Only' },
            ].map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => setRx(opt.val)}
                className={`rounded-md py-1.5 text-xs font-bold border transition-colors ${
                  rx === opt.val
                    ? 'border-[#3da6dd] bg-[#3da6dd] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Price Range */}
        <div className="pt-4">
          <label className="block text-xs font-bold text-slate-700 mb-2">Price Range (Rs)</label>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              placeholder="Min"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#3da6dd] focus:outline-none"
            />
            <input
              type="number"
              min="0"
              placeholder="Max"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#3da6dd] focus:outline-none"
            />
          </div>
        </div>

        {/* Stock & Featured */}
        <div className="pt-4 space-y-3">
          <label className="block text-xs font-bold text-slate-700">Availability</label>
          <CustomCheckbox
            id={`${prefix}-instock`}
            checked={inStockOnly}
            onChange={setInStockOnly}
            label="In-stock medicines only"
          />
          <CustomCheckbox
            id={`${prefix}-featured`}
            checked={featuredOnly}
            onChange={setFeaturedOnly}
            label="Featured deals only"
          />
        </div>
      </div>
    );
  }

  const mobileFilterModal = mounted && showMobileFilters
    ? createPortal(
        <div className="fixed inset-0 top-0 left-0 right-0 bottom-0 z-[85] flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setShowMobileFilters(false)}
            aria-hidden="true"
          />
          <aside className="mc-drawer-left relative z-10 flex h-[100dvh] w-full max-w-[340px] flex-col bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 shrink-0 bg-white">
              <div className="flex items-center gap-2">
                <FilterIcon className="w-4 h-4 text-[#3da6dd]" />
                <h2 className="text-base font-bold text-slate-900">Filter Medicines</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowMobileFilters(false)}
                aria-label="Close filters"
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <CloseIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {renderFilterFields('mob')}
            </div>

            <div className="border-t border-slate-200 bg-slate-50 px-5 py-3.5 flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  resetAll();
                  setShowMobileFilters(false);
                }}
                className="flex-1 rounded-md border border-slate-300 bg-white py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setShowMobileFilters(false)}
                className="flex-1 rounded-md bg-[#3da6dd] py-2.5 text-sm font-bold text-white hover:bg-[#2c93c9]"
              >
                Show {filtered.length} Results
              </button>
            </div>
          </aside>
        </div>,
        document.body
      )
    : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Pharmacy Catalog</h1>
          <p className="text-sm text-slate-500">
            Search by brand name, generic salt formula, dosage form, or manufacturer. Showing {filtered.length} products.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMobileFilters(true)}
            className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 shadow-xs hover:border-[#3da6dd] lg:hidden"
          >
            <FilterIcon className="w-4 h-4 text-[#3da6dd]" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#3da6dd] px-1 text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-600 hover:border-[#3da6dd] hover:text-[#3da6dd] lg:hidden"
            >
              Reset
            </button>
          )}

          <CustomSelect
            value={String(pageSize)}
            onChange={(val) => setPageSize(Number(val) || 12)}
            options={pageSizeOptions}
            className="w-44"
          />

          <CustomSelect
            value={sort}
            onChange={setSort}
            options={sortOptions}
            className="w-56"
          />
        </div>
      </div>

      {/* Applied Filter Chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {activeChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                onClick={chip.clear}
                aria-label={`Remove ${chip.label}`}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
              >
                <CloseIcon className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Organized Desktop Sidebar Filters (sticky within viewport with own scrollbar) */}
        <aside className="mc-neu-card hidden lg:flex lg:flex-col lg:col-span-3 rounded-2xl lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 pt-5 pb-3 shrink-0">
            <h2 className="text-sm font-bold text-slate-900">Filter Medicines</h2>
            <button type="button" onClick={resetAll} className="text-xs font-bold text-[#3da6dd] hover:underline">
              Reset All
            </button>
          </div>
          <div className="mc-filter-scroll flex-1 overflow-y-auto px-5 py-4">
            {renderFilterFields('desk')}
          </div>
        </aside>

        {/* Results Grid */}
        <div ref={gridTopRef} className="lg:col-span-9 scroll-mt-24">
          {!cardsReady ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: filtered.length > 0 ? Math.min(filtered.length, 6) : 6 }).map((_, idx) => (
                <ProductCardSkeleton key={idx} />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            (initialCatalog.products || []).length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center space-y-3 shadow-xs">
                <h3 className="text-lg font-bold text-slate-900">
                  Catalog Updating Soon
                </h3>
                <p className="text-sm text-slate-500 max-w-lg mx-auto">
                  Our pharmacy team is currently adding fresh medicines and wellness products. Please check back shortly or upload your prescription directly.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center space-y-4 shadow-xs">
                <div className="mx-auto flex justify-center">
                  <img
                    src="/icons/no-results.png"
                    alt="No medicines match those filters"
                    className="w-36 h-auto select-none"
                  />
                </div>
                <h3 className="text-lg font-bold text-slate-900">No medicines match those filters</h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Try clearing one of the filters or upload a doctor prescription for specialist sourcing.
                </p>
                <button
                  type="button"
                  onClick={resetAll}
                  className="rounded-md bg-[#3da6dd] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#2c93c9] transition-colors"
                >
                  Show All Products
                </button>
              </div>
            )
          ) : (
            <div className="space-y-8">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {paginated.map((p, idx) => (
                  <Reveal key={p.id} delay={(idx % 3) * 50} className="h-full">
                    <ProductCard product={p} />
                  </Reveal>
                ))}
              </div>

              {totalPages > 1 && (
                <nav aria-label="Catalog pagination" className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => goToPage(1)}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                      safePage <= 1
                        ? 'bg-slate-100/90 text-slate-300 cursor-not-allowed'
                        : 'bg-white text-slate-700 border border-slate-200/80 shadow-xs hover:bg-[#e8f5fc] hover:text-[#2b89ba]'
                    }`}
                  >
                    First
                  </button>

                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => goToPage(safePage - 1)}
                    aria-label="Previous page"
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                      safePage <= 1
                        ? 'bg-slate-100/90 text-slate-300 cursor-not-allowed'
                        : 'bg-white text-slate-700 border border-slate-200/80 shadow-xs hover:bg-[#e8f5fc] hover:text-[#2b89ba]'
                    }`}
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </button>

                  <div className="inline-flex max-w-full overflow-x-auto items-center gap-0.5 sm:gap-1 rounded-full bg-white px-2 py-1 border border-slate-200/80 shadow-xs">
                    {buildPageTokens(safePage, totalPages).map((token) =>
                      typeof token === 'number' ? (
                        <button
                          key={token}
                          type="button"
                          onClick={() => goToPage(token)}
                          aria-current={token === safePage ? 'page' : undefined}
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                            token === safePage
                              ? 'bg-[#3da6dd] text-white shadow-xs'
                              : 'text-slate-600 hover:bg-[#e8f5fc] hover:text-[#2b89ba]'
                          }`}
                        >
                          {token}
                        </button>
                      ) : (
                        <span
                          key={token}
                          className="inline-flex h-8 w-6 shrink-0 items-center justify-center text-xs font-semibold text-slate-400 select-none"
                        >
                          ...
                        </span>
                      )
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => goToPage(safePage + 1)}
                    aria-label="Next page"
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                      safePage >= totalPages
                        ? 'bg-slate-100/90 text-slate-300 cursor-not-allowed'
                        : 'bg-white text-slate-700 border border-slate-200/80 shadow-xs hover:bg-[#e8f5fc] hover:text-[#2b89ba]'
                    }`}
                  >
                    <ChevronRightIcon className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => goToPage(totalPages)}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                      safePage >= totalPages
                        ? 'bg-slate-100/90 text-slate-300 cursor-not-allowed'
                        : 'bg-white text-slate-700 border border-slate-200/80 shadow-xs hover:bg-[#e8f5fc] hover:text-[#2b89ba]'
                    }`}
                  >
                    Last
                  </button>
                </nav>
              )}
            </div>
          )}
        </div>
      </div>

      {mobileFilterModal}
    </div>
  );
}
