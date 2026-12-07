'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import { PillLoader } from '@/components/PillLoader';
import { CustomAlert } from '@/components/ui/CustomControls';
import { Reveal } from '@/components/Reveal';
import { formatRs } from '@/lib/validate';
import {
  ChevronDownIcon,
  LockIcon,
  MedicineReminderIcon,
  QuickRefillIcon,
  SearchIcon,
  SubscriptionOrdersIcon,
  TrackCancelledIcon,
  TrackDeliveredIcon,
  TrackDispatchedIcon,
  TrackPackedIcon,
  TrackPlacedIcon,
  TrackVerifiedIcon,
} from '@/components/Icons';

const STATUS_LABELS = {
  new: 'Placed',
  under_review: 'Verified by Pharmacist',
  packed: 'Packed',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const STATUS_META = {
  new: { Icon: TrackPlacedIcon, color: 'text-[#3da6dd]' },
  under_review: { Icon: TrackVerifiedIcon, color: 'text-amber-500' },
  packed: { Icon: TrackPackedIcon, color: 'text-indigo-500' },
  dispatched: { Icon: TrackDispatchedIcon, color: 'text-[#2b89ba]' },
  delivered: { Icon: TrackDeliveredIcon, color: 'text-[#8fc33e]' },
  cancelled: { Icon: TrackCancelledIcon, color: 'text-rose-500' },
};

function OrderRowCard({ order }) {
  const statusLabel = STATUS_LABELS[order.status] || order.status;
  const meta = STATUS_META[order.status] || STATUS_META.new;
  const StatusIcon = meta.Icon;
  const itemSummary =
    order.lines?.length > 0
      ? order.lines.map((l) => `${l.productName} × ${l.qtyUnits}`).join(', ')
      : order.hasRxAttachment
      ? 'Prescription verification order'
      : 'Pharmacy order';

  return (
    <div className="mc-neu-card mc-neu-card-hover w-full min-w-0 overflow-hidden rounded-3xl p-5 sm:p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="font-mono text-base sm:text-lg font-extrabold text-slate-900 tracking-tight break-all">
            {order.orderNo}
          </div>
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mt-0.5">
            {order.paymentMethod || 'COD'}
          </div>
          <p className="text-xs text-slate-500 mt-2">
            {new Date(order.placedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
        </div>

        <span
          title={statusLabel}
          aria-label={statusLabel}
          className={`shrink-0 inline-flex items-center justify-center ${meta.color}`}
        >
          <StatusIcon className="w-8 h-8" />
        </span>
      </div>

      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm sm:text-base font-bold text-slate-900 leading-snug line-clamp-2 break-words">
            {itemSummary}
          </p>
          <p className="text-xs text-slate-500 mt-1 truncate">
            {order.deliverySlot || 'Standard delivery'}
          </p>
        </div>

        <div className="text-right shrink-0">
          <div className="text-lg sm:text-xl font-extrabold text-slate-900">
            {formatRs(order.total)}
          </div>
          <Link
            href={`/track?q=${encodeURIComponent(order.orderNo)}`}
            className="inline-block text-sm font-bold text-slate-900 hover:text-[#3da6dd] transition-colors mt-1"
          >
            Track Order
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AccountPage() {
  const { user, loading, refreshUser } = useAuth();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [orderQuery, setOrderQuery] = useState('');
  const [showOlderOrders, setShowOlderOrders] = useState(false);
  const [inquiries, setInquiries] = useState([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(true);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setPhone(user.phone || '');
      setWhatsappPhone(user.whatsappPhone || '');
      setCity(user.city || '');
      setArea(user.area || '');
      setDeliveryAddress(user.deliveryAddress || '');

      fetch('/api/auth/orders', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : { orders: [] }))
        .then((d) => setOrders(Array.isArray(d.orders) ? d.orders : []))
        .catch(() => setOrders([]))
        .finally(() => setOrdersLoading(false));

      fetch('/api/contact', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : { inquiries: [] }))
        .then((d) => setInquiries(Array.isArray(d.inquiries) ? d.inquiries : []))
        .catch(() => setInquiries([]))
        .finally(() => setInquiriesLoading(false));
    } else if (!loading) {
      setOrdersLoading(false);
      setInquiriesLoading(false);
    }
  }, [user, loading]);

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) => {
      const statusText = (STATUS_LABELS[o.status] || o.status || '').toLowerCase();
      const orderNo = (o.orderNo || '').toLowerCase();
      const productText = (o.lines || []).map((l) => l.productName || '').join(' ').toLowerCase();
      return orderNo.includes(q) || statusText.includes(q) || productText.includes(q);
    });
  }, [orders, orderQuery]);

  const latestOrders = filteredOrders.slice(0, 2);
  const olderOrders = filteredOrders.slice(2);

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <PillLoader size="lg" label="MediesCare" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-[#3da6dd]">
            <LockIcon className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">Sign In to View Your Account</h1>
          <p className="text-sm text-slate-500">
            Log in or create an account to manage your saved delivery details and view past orders.
          </p>
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <Link href="/login?next=/account" className="rounded-md bg-[#3da6dd] py-2.5 text-sm font-bold text-white hover:bg-[#2c93c9]">
              Log In
            </Link>
            <Link href="/signup?next=/account" className="rounded-md border border-slate-200 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">
              Sign Up
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function saveProfile(e) {
    e.preventDefault();
    setSaving(true);
    setStatus({ type: '', message: '' });
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ fullName, phone, whatsappPhone, city, area, deliveryAddress }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatus({ type: 'error', message: json.error || 'Could not update profile.' });
      } else {
        await refreshUser();
        setStatus({ type: 'success', message: 'Profile and delivery details updated.' });
      }
    } catch (_) {
      setStatus({ type: 'error', message: 'Network error updating profile.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
      {/* Account Summary Header (clean without extra Log Out button) */}
      <div className="mc-neu-card flex items-center gap-3.5 rounded-2xl p-5">
        {user.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={user.fullName}
            className="h-12 w-12 rounded-full object-cover border border-slate-200"
          />
        ) : (
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#3da6dd] text-base font-bold text-white">
            {(user.fullName || user.email || 'U').slice(0, 2).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold text-slate-900 truncate">{user.fullName}</h1>
          <p className="text-sm text-slate-500 truncate">{user.email}</p>
        </div>
      </div>

      {/* Member Care Hub Quick Navigation */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Reveal delay={0} className="h-full">
          <Link
            href="/care/reminders"
            className="mc-neu-card mc-neu-card-hover group flex h-full items-center gap-4 rounded-2xl p-4"
          >
            <MedicineReminderIcon className="w-16 h-16 shrink-0 text-[#3da6dd]" />
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-slate-900 group-hover:text-[#3da6dd] transition-colors">
                Medicine Reminders
              </p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Set dosage times and upcoming refill alert dates.
              </p>
            </div>
          </Link>
        </Reveal>
        <Reveal delay={60} className="h-full">
          <Link
            href="/care/refills"
            className="mc-neu-card mc-neu-card-hover group flex h-full items-center gap-4 rounded-2xl p-4"
          >
            <QuickRefillIcon className="w-16 h-16 shrink-0 text-[#3da6dd]" />
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-slate-900 group-hover:text-[#3da6dd] transition-colors">
                Quick Refill Orders
              </p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Reorder previously purchased medicines in one tap.
              </p>
            </div>
          </Link>
        </Reveal>
        <Reveal delay={120} className="h-full">
          <Link
            href="/care/subscriptions"
            className="mc-neu-card mc-neu-card-hover group flex h-full items-center gap-4 rounded-2xl p-4"
          >
            <SubscriptionOrdersIcon className="w-16 h-16 shrink-0 text-[#3da6dd]" />
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-slate-900 group-hover:text-[#3da6dd] transition-colors">
                Subscription Orders
              </p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Schedule recurring deliveries every 15 to 60 days.
              </p>
            </div>
          </Link>
        </Reveal>
      </div>

      {status.message && (
        <CustomAlert variant={status.type === 'success' ? 'success' : 'error'}>
          {status.message}
        </CustomAlert>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Saved Delivery Details */}
        <form
          onSubmit={saveProfile}
          className="lg:col-span-5 min-w-0 w-full rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Saved Delivery Details</h2>
            <p className="text-xs text-slate-500 mt-0.5">Auto-filled on checkout and prescription uploads.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:border-[#3da6dd]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Mobile Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03001234567"
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:border-[#3da6dd]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">WhatsApp Number</label>
              <input
                type="tel"
                value={whatsappPhone}
                onChange={(e) => setWhatsappPhone(e.target.value)}
                placeholder="Same as mobile phone"
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:border-[#3da6dd]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:border-[#3da6dd]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Area / Sector</label>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:border-[#3da6dd]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Delivery Address</label>
              <input
                type="text"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:border-[#3da6dd]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-md bg-[#3da6dd] py-2.5 text-sm font-bold text-white hover:bg-[#2c93c9] disabled:opacity-60 transition-colors"
          >
            {saving ? 'Saving...' : 'Save Delivery Details'}
          </button>
        </form>

        {/* Enhanced Past Orders History */}
        <section className="lg:col-span-7 min-w-0 w-full rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Past Orders {orders.length > 0 ? `(${orders.length})` : ''}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Search by order number, medicine name, or order status.</p>
            </div>
            <Link href="/track" className="text-xs font-bold text-[#3da6dd] hover:underline">
              Track by ID
            </Link>
          </div>

          {!ordersLoading && orders.length > 0 && (
            <div className="relative">
              <SearchIcon className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="search"
                value={orderQuery}
                onChange={(e) => setOrderQuery(e.target.value)}
                placeholder="Search by order # (MC-...), product, or status (Delivered, Placed...)"
                className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-[#3da6dd]"
              />
            </div>
          )}

          {ordersLoading ? (
            <div className="py-10 flex justify-center">
              <PillLoader size="sm" label="" />
            </div>
          ) : orders.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-slate-500">You haven&apos;t placed any orders yet.</p>
              <Link
                href="/catalog"
                className="inline-block rounded-md border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:border-[#3da6dd] hover:text-[#3da6dd] transition-colors"
              >
                Browse Medicines
              </Link>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-700">No orders match &ldquo;{orderQuery.trim()}&rdquo;</p>
              <button
                type="button"
                onClick={() => setOrderQuery('')}
                className="text-xs font-bold text-[#3da6dd] hover:underline"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {latestOrders.map((o) => (
                <OrderRowCard key={o.id} order={o} />
              ))}

              {olderOrders.length > 0 && (
                <div className="pt-1">
                  <button
                    type="button"
                    aria-expanded={showOlderOrders}
                    onClick={() => setShowOlderOrders((prev) => !prev)}
                    className="flex w-full items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 hover:border-[#3da6dd] hover:text-[#3da6dd] transition-colors"
                  >
                    <span>
                      {showOlderOrders
                        ? `Hide Older Orders (${olderOrders.length})`
                        : `View All Older Orders (${olderOrders.length} more)`}
                    </span>
                    <ChevronDownIcon
                      className={`w-4 h-4 transition-transform duration-200 ${showOlderOrders ? 'rotate-180 text-[#3da6dd]' : ''}`}
                    />
                  </button>

                  {showOlderOrders && (
                    <div className="mt-3 space-y-3">
                      {olderOrders.map((o) => (
                        <OrderRowCard key={o.id} order={o} />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Customer Inquiries & Pharmacy Care Desk Responses */}
        <section className="lg:col-span-12 min-w-0 w-full rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Customer Inquiries {inquiries.length > 0 ? `(${inquiries.length})` : ''}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Messages submitted via Contact Us and responses from the MediesCare Pharmacy desk.
              </p>
            </div>
            <Link href="/contact" className="text-xs font-bold text-[#3da6dd] hover:underline">
              Send New Inquiry
            </Link>
          </div>

          {inquiriesLoading ? (
            <div className="py-8 flex justify-center">
              <PillLoader size="sm" label="" />
            </div>
          ) : inquiries.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm text-slate-500">You have not submitted any inquiries yet.</p>
              <Link
                href="/contact"
                className="inline-block rounded-md border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:border-[#3da6dd] hover:text-[#3da6dd] transition-colors"
              >
                Ask Our Pharmacy Team
              </Link>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {inquiries.map((inq) => {
                const st = inq.status || 'new';
                const badgeClass =
                  st === 'resolved'
                    ? 'bg-[#f1f9e6] text-[#6d9828] border-medical-200'
                    : st === 'in_progress'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : st === 'archived'
                    ? 'bg-slate-100 text-slate-600 border-slate-200'
                    : 'bg-sky-50 text-sky-700 border-sky-200';
                const label =
                  st === 'resolved'
                    ? 'Resolved'
                    : st === 'in_progress'
                    ? 'In Progress'
                    : st === 'archived'
                    ? 'Archived'
                    : 'Sent to Desk';
                return (
                  <div key={inq.id} className="mc-neu-card mc-neu-card-hover rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-slate-700">
                        {inq.inquiryNo}
                      </span>
                      <span className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${badgeClass}`}>
                        {label}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800 whitespace-pre-line">{inq.message}</p>
                    {inq.staffNotes ? (
                      <div className="rounded-md border border-sky-200 bg-sky-50/70 p-2.5 space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-[#2b89ba]">
                          Pharmacy Desk Response
                        </p>
                        <p className="text-xs text-slate-700 whitespace-pre-line">{inq.staffNotes}</p>
                      </div>
                    ) : null}
                    <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200/70 flex justify-between gap-2">
                      <span>{new Date(inq.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
                      {inq.repliedAt ? (
                        <span>Replied {new Date(inq.repliedAt).toLocaleDateString()}</span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
