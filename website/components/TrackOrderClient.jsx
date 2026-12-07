'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { formatRs } from '@/lib/validate';
import { PillLoader } from './PillLoader';
import { CustomAlert } from './ui/CustomControls';
import {
  CheckIcon,
  SearchIcon,
  TrackCancelledIcon,
  TrackDeliveredIcon,
  TrackDispatchedIcon,
  TrackPackedIcon,
  TrackPlacedIcon,
  TrackVerifiedIcon,
  TruckFastIcon,
} from './Icons';
import { Reveal } from './Reveal';

const STEPS = [
  { key: 'new', label: 'Placed', Icon: TrackPlacedIcon },
  { key: 'under_review', label: 'Verified by Pharmacist', Icon: TrackVerifiedIcon },
  { key: 'packed', label: 'Packed', Icon: TrackPackedIcon },
  { key: 'dispatched', label: 'Dispatched', Icon: TrackDispatchedIcon },
  { key: 'delivered', label: 'Delivered', Icon: TrackDeliveredIcon },
];

const STEP_INDEX = {
  new: 0,
  under_review: 1,
  packed: 2,
  dispatched: 3,
  delivered: 4,
};

export default function TrackOrderClient() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQ);
  const [orders, setOrders] = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function lookup(term) {
    const clean = String(term || '').trim();
    if (clean.length < 3) {
      setError('Enter your order tracking ID (e.g. MC-...) or phone number.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/track?q=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) setError(data.error || 'Could not fetch tracking info.');
      else {
        setOrders(data.orders || []);
        setSearched(true);
      }
    } catch (_) {
      setError('Network error looking up order.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialQ.trim().length >= 3) {
      lookup(initialQ);
    }
  }, [initialQ]);

  function onSubmit(e) {
    e.preventDefault();
    lookup(query);
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-8">
      <Reveal>
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Track Your Pharmacy Order</h1>
          <p className="text-sm text-slate-500">
            Enter your Mediescare Order Tracking ID (e.g. <span className="font-mono">MC-2611-...</span>) or the phone number used at checkout.
          </p>
        </div>
      </Reveal>

      <form onSubmit={onSubmit} className="mx-auto max-w-2xl">
        <div className="flex items-center gap-2 rounded-full bg-[#eef4fa] p-1.5 pl-4 sm:pl-5 border border-white shadow-[0_8px_24px_-6px_rgba(148,163,184,0.38),0_-2px_10px_rgba(255,255,255,0.95)] focus-within:bg-white focus-within:border-[#3da6dd]/40 focus-within:ring-2 focus-within:ring-[#3da6dd]/20 transition-all">
          <SearchIcon className="w-5 h-5 text-[#73869c] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Order ID (MC-...) or Phone (03001234567)"
            style={{ border: 'none', outline: 'none', boxShadow: 'none' }}
            className="flex-1 min-w-0 bg-transparent py-2 text-sm sm:text-base text-slate-800 placeholder:text-[#73869c] border-0 outline-none ring-0 shadow-none focus:border-0 focus:outline-none focus:ring-0 focus:shadow-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-full bg-[#3da6dd] px-5 sm:px-6 py-2.5 text-sm font-bold text-white hover:bg-[#2c93c9] disabled:opacity-60 transition-colors shrink-0 shadow-xs"
          >
            {loading ? 'Searching...' : 'Track'}
          </button>
        </div>
      </form>

      {loading && (
        <div className="py-4 flex justify-center">
          <PillLoader size="md" label="Checking live order status..." />
        </div>
      )}

      {error && (
        <div className="mx-auto max-w-xl">
          <CustomAlert variant="error">{error}</CustomAlert>
        </div>
      )}

      {searched && orders.length === 0 && !error && (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No orders matched &ldquo;{query}&rdquo;. Double check your phone number or tracking ID.
        </div>
      )}

      <div className="space-y-6">
        {orders.map((order) => {
          const cancelled = order.status === 'cancelled';
          const stepIdx = STEP_INDEX[order.status] ?? 0;

          return (
            <div key={order.id} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <span className="text-xs font-bold uppercase text-brand-600">Order Reference</span>
                  <h2 className="text-xl font-extrabold font-mono text-slate-900">{order.orderNo}</h2>
                  <p className="text-xs text-slate-500">
                    {order.customerName} &bull; {order.deliveryAddress}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-lg font-extrabold text-slate-900">{formatRs(order.total)}</div>
                  <div className="text-xs text-slate-500 uppercase">{order.paymentMethod} &bull; {order.deliverySlot}</div>
                </div>
              </div>

              {cancelled ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-center gap-3">
                  <TrackCancelledIcon className="w-6 h-6 text-rose-600 shrink-0" />
                  <div>
                    <strong>Order Cancelled</strong>{order.cancelReason ? `: ${order.cancelReason}` : ''}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3.5 pt-2 sm:grid-cols-3 lg:grid-cols-5">
                  {STEPS.map((st, idx) => {
                    const done = idx <= stepIdx;
                    const StepIcon = st.Icon;
                    const isLastOnTwoCol = idx === STEPS.length - 1 ? 'col-span-2 sm:col-span-1' : '';
                    return (
                      <div
                        key={st.key}
                        className={`relative rounded-2xl border-[1.5px] px-3 py-4 text-center transition ${isLastOnTwoCol} ${
                          done
                            ? 'border-[#8fc33e] bg-[#f2faea] text-[#6d9828]'
                            : 'border-slate-200 bg-slate-50/70 text-slate-400'
                        }`}
                      >
                        {done ? (
                          <span
                            aria-hidden="true"
                            className="absolute -top-2.5 left-3 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#8fc33e] text-white ring-2 ring-white shadow-xs"
                          >
                            <CheckIcon className="w-3 h-3" />
                          </span>
                        ) : null}
                        <div className="mx-auto mb-2 flex h-10 items-center justify-center">
                          <StepIcon className={`w-9 h-9 ${done ? 'text-[#8fc33e]' : 'text-slate-300'}`} />
                        </div>
                        <div className={`text-xs font-bold leading-snug ${done ? 'text-[#5c841f]' : 'text-slate-400'}`}>
                          {st.label}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {(order.riderName || order.trackingRef) && (
                <div className="rounded-xl bg-brand-50 border border-brand-200 px-4 py-3 text-xs text-brand-900 flex items-center gap-2.5">
                  <TruckFastIcon className="w-4 h-4 text-brand-600 shrink-0" />
                  <span>
                    Courier: <strong>{order.riderName || 'Mediescare Rider'}</strong>
                    {order.riderPhone ? ` (${order.riderPhone})` : ''}
                    {order.trackingRef ? ` • Tracking # ${order.trackingRef}` : ''}
                  </span>
                </div>
              )}

              {order.pharmacistNotes && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-xs text-slate-700">
                  <strong>Pharmacist Note:</strong> {order.pharmacistNotes}
                </div>
              )}

              {order.lines && order.lines.length > 0 && (
                <div className="border-t border-slate-100 pt-3">
                  <h3 className="text-xs font-bold uppercase text-slate-400 mb-2">Medicines</h3>
                  <div className="space-y-1.5 text-sm">
                    {order.lines.map((l, i) => (
                      <div key={i} className="flex justify-between">
                        <span className="text-slate-700">{l.productName} ({l.qtyUnits} x {l.unitName})</span>
                        <span className="font-semibold text-slate-900">{formatRs(l.netAmount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
