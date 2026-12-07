'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import { useCart } from '@/components/CartContext';
import { PillLoader } from '@/components/PillLoader';
import { CareAuthGate, CareNavTabs } from '@/components/CareNavTabs';
import { CustomAlert } from '@/components/ui/CustomControls';
import { Reveal } from '@/components/Reveal';
import { formatRs, getProductSlug } from '@/lib/validate';
import { CartIcon, CheckCircleIcon, PackageCheckIcon, SearchIcon } from '@/components/Icons';

export default function RefillOrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const { addItem, setDrawerOpen } = useCart();
  const router = useRouter();

  const [orders, setOrders] = useState([]);
  const [catalogMap, setCatalogMap] = useState(new Map());
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    Promise.all([
      fetch('/api/auth/orders', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/catalog', { cache: 'no-store' }).then((r) => r.json()),
    ])
      .then(([ordersRes, catalogRes]) => {
        setOrders(ordersRes.orders || []);
        const map = new Map();
        for (const p of catalogRes.products || []) {
          map.set(p.id, p);
        }
        setCatalogMap(map);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  const previousMedicines = useMemo(() => {
    const seen = new Map();
    for (const order of orders) {
      for (const line of order.lines || []) {
        const key = `${line.productId}::${line.unitId || ''}`;
        if (seen.has(key)) {
          const existing = seen.get(key);
          existing.timesOrdered += 1;
          continue;
        }
        const liveProduct = catalogMap.get(line.productId) || null;
        seen.set(key, {
          key,
          productId: line.productId,
          productName: liveProduct?.label || line.productName,
          genericName: liveProduct?.genericName || '',
          unitId: line.unitId,
          unitName: line.unitName || liveProduct?.packUnit || 'Pack',
          lastQty: line.qtyUnits || 1,
          lastOrderedAt: order.placedAt,
          orderNo: order.orderNo,
          timesOrdered: 1,
          liveProduct,
        });
      }
    }
    return Array.from(seen.values());
  }, [orders, catalogMap]);

  const filteredMedicines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return previousMedicines;
    return previousMedicines.filter((item) =>
      `${item.productName} ${item.genericName} ${item.orderNo}`.toLowerCase().includes(q)
    );
  }, [previousMedicines, searchQuery]);

  const ordersWithLines = useMemo(
    () => orders.filter((o) => Array.isArray(o.lines) && o.lines.length > 0),
    [orders]
  );

  function addSingleRefill(entry, goCheckout = false) {
    const prod = entry.liveProduct;
    if (!prod || !prod.inStock) {
      setNotice(`${entry.productName} is currently out of stock. Contact our pharmacist for alternatives.`);
      return;
    }
    const unit = (prod.units || []).find((u) => u.id === entry.unitId) || prod.units?.[0] || null;
    addItem(prod, unit, entry.lastQty || 1);
    setNotice(`${entry.productName} added to your refill cart.`);
    if (goCheckout) {
      router.push('/checkout');
    } else {
      setDrawerOpen(true);
    }
  }

  function reorderWholeOrder(order) {
    let addedCount = 0;
    let unavailable = [];
    for (const line of order.lines || []) {
      const prod = catalogMap.get(line.productId);
      if (prod && prod.inStock) {
        const unit = (prod.units || []).find((u) => u.id === line.unitId) || prod.units?.[0] || null;
        addItem(prod, unit, line.qtyUnits || 1);
        addedCount += 1;
      } else {
        unavailable.push(line.productName);
      }
    }
    if (addedCount > 0) {
      setDrawerOpen(true);
      setNotice(
        unavailable.length > 0
          ? `Added ${addedCount} available item(s) from ${order.orderNo}. Out of stock: ${unavailable.join(', ')}.`
          : `Added all ${addedCount} item(s) from ${order.orderNo} to your cart.`
      );
    } else {
      setNotice(`Items from ${order.orderNo} are currently out of stock.`);
    }
  }

  if (authLoading) {
    return (
      <div className="py-20 flex justify-center">
        <PillLoader size="lg" label="Loading refill orders..." />
      </div>
    );
  }

  if (!user) {
    return (
      <CareAuthGate
        title="Sign In for Quick Refills"
        description="Access your previously ordered medicines and reorder individual items or full past orders with one tap."
        nextPath="/care/refills"
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      <Reveal>
        <div className="space-y-1.5">
          <span className="inline-block rounded-md bg-[#eef8fe] px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-[#2b89ba]">
            Member Care Hub
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Quick Refill Orders</h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Reorder medicines from your previous purchases with updated pricing and instant cart placement.
          </p>
        </div>
      </Reveal>

      <CareNavTabs active="refills" />

      {notice ? <CustomAlert variant="info">{notice}</CustomAlert> : null}

      {loading ? (
        <div className="py-16 flex justify-center">
          <PillLoader size="md" label="Loading your order history..." />
        </div>
      ) : previousMedicines.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-4">
          <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#eef8fe] text-[#3da6dd]">
            <PackageCheckIcon className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900">No Past Medicine Orders Found</h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Once you place an order while signed in, all purchased medicines will appear here for fast one-click refills.
            </p>
          </div>
          <Link
            href="/products"
            className="inline-flex items-center gap-2 rounded-lg bg-[#3da6dd] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#2c93c9] transition-colors"
          >
            Browse Medicines
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Section 1: Previously Ordered Medicines */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Previously Purchased Medicines</h2>
                <p className="text-xs text-slate-500">
                  {previousMedicines.length} item{previousMedicines.length === 1 ? '' : 's'} ready for quick reorder
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter past medicines..."
                  className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white pl-9 pr-3.5 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#3da6dd] transition-colors"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMedicines.map((entry) => {
                const prod = entry.liveProduct;
                const unit = prod ? (prod.units || []).find((u) => u.id === entry.unitId) || prod.units?.[0] : null;
                const price = unit ? unit.price : null;
                const inStock = Boolean(prod?.inStock);

                return (
                  <div
                    key={entry.key}
                    className="mc-neu-card mc-neu-card-hover flex flex-col justify-between rounded-2xl p-4 space-y-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        {prod ? (
                          <Link
                            href={`/products/${getProductSlug(prod)}`}
                            className="text-sm font-bold text-slate-900 hover:text-[#3da6dd] transition-colors leading-snug"
                          >
                            {entry.productName}
                          </Link>
                        ) : (
                          <span className="text-sm font-bold text-slate-900 leading-snug">{entry.productName}</span>
                        )}
                        <span
                          className={`shrink-0 text-[10px] font-bold uppercase ${
                            inStock ? 'text-[#5d8722]' : 'text-slate-400'
                          }`}
                        >
                          {inStock ? 'Available' : 'Out of Stock'}
                        </span>
                      </div>

                      {entry.genericName ? (
                        <p className="text-xs text-slate-500">{entry.genericName}</p>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 pt-1">
                        <span>
                          {entry.unitName} &times; {entry.lastQty}
                        </span>
                        {price !== null ? (
                          <span className="text-sm font-extrabold text-slate-900">{formatRs(price)}</span>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Last ordered {new Date(entry.lastOrderedAt).toLocaleDateString()} ({entry.timesOrdered}x)
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={!inStock}
                        onClick={() => addSingleRefill(entry, false)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#3da6dd] py-2 px-3 text-xs font-bold text-white hover:bg-[#2c93c9] disabled:opacity-45 transition-colors"
                      >
                        <CartIcon className="w-3.5 h-3.5" />
                        Add Refill
                      </button>
                      <button
                        type="button"
                        disabled={!inStock}
                        onClick={() => addSingleRefill(entry, true)}
                        className="rounded-lg border border-slate-200 py-2 px-3 text-xs font-bold text-slate-700 hover:border-[#8fc33e] hover:text-[#5d8722] disabled:opacity-50 transition-colors"
                      >
                        Checkout
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 2: Reorder Complete Past Orders */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">Reorder Complete Past Orders</h2>
              <p className="text-xs text-slate-500">Repeat an entire prescription or monthly basket in one action.</p>
            </div>

            <div className="space-y-3">
              {ordersWithLines.map((order) => (
                <div
                  key={order.id}
                  className="mc-neu-card mc-neu-card-hover flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl p-4"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-slate-900">{order.orderNo}</span>
                      <span className="text-xs text-slate-500">
                        {new Date(order.placedAt).toLocaleDateString([], { dateStyle: 'medium' })}
                      </span>
                      <span className="text-xs font-extrabold text-slate-900">{formatRs(order.total)}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {order.lines.map((l, i) => (
                        <span
                          key={`${order.id}-${i}`}
                          className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          {l.productName} &times; {l.qtyUnits}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => reorderWholeOrder(order)}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#8fc33e] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#7ab02d] transition-colors"
                  >
                    <CheckCircleIcon className="w-4 h-4" />
                    Reorder All Items
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
