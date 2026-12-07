'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCart } from './CartContext';
import { useBodyScrollLock } from '@/lib/scrollLock';
import { CloseIcon, EmptyCartIllustrationIcon, LockIcon, MinusIcon, PlusIcon, TrashIcon } from './Icons';
import { CustomAlert, ConfirmDialog } from './ui/CustomControls';
import { formatRs, getProductSlug } from '@/lib/validate';

export default function CartDrawer() {
  const {
    items, itemCount, subtotal, discount, deliveryFee, freeAbove, total, hasRxItem,
    drawerOpen, setDrawerOpen, updateQty, removeItem, clearCart,
  } = useCart();

  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [pendingRemoveItem, setPendingRemoveItem] = useState(null);

  useBodyScrollLock(drawerOpen);

  useEffect(() => {
    if (drawerOpen) {
      setMounted(true);
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => setVisible(true));
      });
      return () => cancelAnimationFrame(id);
    }
    setVisible(false);
    const timer = setTimeout(() => setMounted(false), 300);
    return () => clearTimeout(timer);
  }, [drawerOpen]);

  if (!mounted) return null;

  const remainingForFree = freeAbove > 0 ? Math.max(0, freeAbove - subtotal) : 0;
  const freeDeliveryPct = freeAbove > 0 ? Math.min(100, Math.round((subtotal / freeAbove) * 100)) : 100;

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-300 ease-out ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div
        className="fixed inset-0 bg-slate-900/45"
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside
        className={`relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl transform transition-transform duration-300 ease-out ${
          visible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            Your Cart{itemCount > 0 ? ` (${itemCount})` : ''}
          </h2>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            aria-label="Close cart"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        {items.length > 0 && freeAbove > 0 && (
          <div className="border-b border-slate-100 bg-slate-50/80 px-5 py-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700">
              <span>
                {remainingForFree === 0
                  ? 'Free Local Delivery unlocked!'
                  : `Add ${formatRs(remainingForFree)} more for Free Local Delivery`}
              </span>
              <span className="font-bold text-[#8fc33e] shrink-0">{freeDeliveryPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                style={{ width: `${freeDeliveryPct}%` }}
                className="h-full rounded-full bg-[#8fc33e] transition-all duration-500 ease-out"
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <EmptyCartIllustrationIcon className="w-24 h-24 mb-4" />
              <p className="text-base font-bold text-slate-900 mb-4">Your cart is empty</p>
              <div className="mt-1 flex flex-wrap justify-center gap-2">
                <Link
                  href="/catalog"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-md bg-brand-400 px-4 py-2 text-sm font-bold text-white hover:bg-brand-500 transition-colors"
                >
                  Browse Medicines
                </Link>
                <Link
                  href="/prescription"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-md border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Upload Rx
                </Link>
              </div>
            </div>
          ) : (
            items.map((item) => {
              const lineGross = item.unitPrice * item.qtyUnits;
              const lineNet = lineGross - Math.round((lineGross * (item.discountPercent || 0)) / 100);
              return (
                <div key={`${item.productId}-${item.unitId}`} className="mc-neu-card rounded-xl p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/products/${encodeURIComponent(getProductSlug({ id: item.productId, label: item.label }))}`}
                        onClick={() => setDrawerOpen(false)}
                        className="font-bold text-slate-900 hover:text-brand-500 text-sm block truncate"
                      >
                        {item.label}
                      </Link>
                      <p className="text-xs text-slate-500 truncate">
                        {[item.genericName, item.unitName].filter(Boolean).join(' • ')}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {item.rxRequired && (
                          <span className="inline-flex items-center rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            Rx Required
                          </span>
                        )}
                        {item.coldChain && (
                          <span className="inline-flex items-center rounded-md bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
                            Cold Chain 2-8°C
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingRemoveItem(item)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                      aria-label={`Remove ${item.label}`}
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => {
                          if (item.qtyUnits <= 1) {
                            setPendingRemoveItem(item);
                          } else {
                            updateQty(item.productId, item.unitId, item.qtyUnits - 1);
                          }
                        }}
                        className="px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 transition-colors"
                        aria-label="Decrease quantity"
                      >
                        <MinusIcon className="w-3.5 h-3.5" />
                      </button>
                      <span className="min-w-[2.1rem] text-center text-sm font-bold text-slate-900">{item.qtyUnits}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.productId, item.unitId, item.qtyUnits + 1)}
                        className="px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 transition-colors"
                        aria-label="Increase quantity"
                      >
                        <PlusIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-slate-900">{formatRs(lineNet)}</div>
                      {item.discountPercent > 0 && (
                        <div className="text-[11px] text-medical-logo font-semibold">{item.discountPercent}% off applied</div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-slate-200 bg-white px-5 py-4 space-y-3">
            {hasRxItem && (
              <CustomAlert variant="warning" className="mc-neu-shadow border-0 text-xs py-2.5 px-3">
                Your cart includes prescription-only (Rx) medicine(s). You will attach your prescription on checkout.
              </CustomAlert>
            )}
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatRs(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-medical-600 font-medium">
                  <span>Product Discounts</span>
                  <span>-{formatRs(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Delivery Fee</span>
                <span>{deliveryFee === 0 ? 'Free' : formatRs(deliveryFee)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <span>Total</span>
                <span>{formatRs(total)}</span>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="rounded-md border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
              >
                Clear Cart
              </button>
              <Link
                href="/checkout"
                onClick={() => setDrawerOpen(false)}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-md bg-[#3da6dd] py-3 text-center text-sm font-bold text-white shadow-sm hover:bg-[#2c93c9] transition-colors"
              >
                <LockIcon className="w-4 h-4 shrink-0" />
                <span>Proceed to Checkout</span>
              </Link>
            </div>
          </div>
        )}
      </aside>

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearCart();
          setConfirmClearOpen(false);
        }}
        title="Clear Pharmacy Cart?"
        description={
          <span>
            Are you sure you want to remove all <strong>{items.length}</strong> medicine(s) from your cart? This action cannot be undone.
          </span>
        }
        cancelLabel="Keep Items"
        confirmLabel="Yes, Clear Cart"
        variant="danger"
        icon={<TrashIcon className="w-4 h-4" />}
      />

      <ConfirmDialog
        open={Boolean(pendingRemoveItem)}
        onClose={() => setPendingRemoveItem(null)}
        onConfirm={() => {
          if (pendingRemoveItem) {
            removeItem(pendingRemoveItem.productId, pendingRemoveItem.unitId);
          }
          setPendingRemoveItem(null);
        }}
        title="Remove Medicine from Cart?"
        description={
          pendingRemoveItem ? (
            <span>
              Remove <strong>{pendingRemoveItem.label}</strong> ({pendingRemoveItem.unitName}) from your pharmacy cart?
            </span>
          ) : ''
        }
        cancelLabel="Keep Item"
        confirmLabel="Yes, Remove"
        variant="danger"
        icon={<TrashIcon className="w-4 h-4" />}
      />
    </div>
  );
}
