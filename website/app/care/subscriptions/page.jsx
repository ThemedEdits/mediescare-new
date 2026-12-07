'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import { PillLoader } from '@/components/PillLoader';
import { CareAuthGate, CareNavTabs } from '@/components/CareNavTabs';
import { ConfirmDialog, CustomAlert, CustomSelect } from '@/components/ui/CustomControls';
import { Reveal } from '@/components/Reveal';
import { formatRs } from '@/lib/validate';
import { CheckCircleIcon, PackageCheckIcon, PlusIcon, SearchIcon, TrashIcon } from '@/components/Icons';

const INTERVAL_OPTIONS = [
  { value: '15', label: 'Every 15 Days' },
  { value: '30', label: 'Every 30 Days (Monthly)' },
  { value: '45', label: 'Every 45 Days' },
  { value: '60', label: 'Every 60 Days' },
];

const SLOT_OPTIONS = [
  { value: 'Express (Within 90 mins)', label: 'Express (Within 90 mins)' },
  { value: 'Same Day Afternoon (1 PM - 5 PM)', label: 'Same Day Afternoon (1 PM - 5 PM)' },
  { value: 'Evening Slot (5 PM - 9 PM)', label: 'Evening Slot (5 PM - 9 PM)' },
  { value: 'Next Morning (9 AM - 1 PM)', label: 'Next Morning (9 AM - 1 PM)' },
];

const PAYMENT_OPTIONS = [
  { value: 'cod', label: 'Cash on Delivery (COD)' },
  { value: 'online_transfer', label: 'Online Bank / Wallet Transfer' },
];

export default function SubscriptionsPage() {
  const { user, loading: authLoading } = useAuth();
  const [subscriptions, setSubscriptions] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);

  const [productQuery, setProductQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [qtyUnits, setQtyUnits] = useState(1);
  const [intervalDays, setIntervalDays] = useState('30');
  const [nextDeliveryDate, setNextDeliveryDate] = useState(() => {
    const d = new Date(Date.now() + 30 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliverySlot, setDeliverySlot] = useState('Express (Within 90 mins)');
  const [paymentMethod, setPaymentMethod] = useState('cod');

  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [pendingDeleteSub, setPendingDeleteSub] = useState(null);
  const [pendingOrderSub, setPendingOrderSub] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [recentOrder, setRecentOrder] = useState(null);

  useEffect(() => {
    if (!user) return;
    setDeliveryAddress((prev) => prev || [user.deliveryAddress, user.area, user.city].filter(Boolean).join(', '));
    setLoading(true);
    Promise.all([
      fetch('/api/care/subscriptions', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/catalog', { cache: 'no-store' }).then((r) => r.json()),
    ])
      .then(([subRes, catRes]) => {
        setSubscriptions(subRes.subscriptions || []);
        setProducts((catRes.products || []).filter((p) => p.inStock));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  const matchingProducts = productQuery.trim().length >= 2 && !selectedProduct
    ? products
        .filter((p) =>
          `${p.label} ${p.genericName || ''} ${p.manufacturer || ''}`
            .toLowerCase()
            .includes(productQuery.trim().toLowerCase())
        )
        .slice(0, 7)
    : [];

  function chooseProduct(p) {
    setSelectedProduct(p);
    setProductQuery(p.label);
    setSelectedUnitId(p.units?.[0]?.id || `${p.id}-default`);
  }

  async function handleCreate(e) {
    e.preventDefault();
    setFeedback({ type: '', message: '' });
    if (!selectedProduct) {
      setFeedback({ type: 'error', message: 'Please search and select a medicine from the list.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/care/subscriptions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          productId: selectedProduct.id,
          unitId: selectedUnitId,
          qtyUnits: Number(qtyUnits),
          intervalDays: Number(intervalDays),
          nextDeliveryDate,
          deliveryAddress,
          deliverySlot,
          paymentMethod,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Could not create subscription schedule.' });
      } else {
        setSubscriptions((prev) => [json.subscription, ...prev]);
        setSelectedProduct(null);
        setProductQuery('');
        setQtyUnits(1);
        setFeedback({ type: 'success', message: 'Recurring delivery schedule saved.' });
      }
    } catch (_) {
      setFeedback({ type: 'error', message: 'Network error saving subscription.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleStatus(sub) {
    const nextStatus = sub.status === 'active' ? 'paused' : 'active';
    setBusyId(sub.id);
    setFeedback({ type: '', message: '' });
    try {
      const res = await fetch(`/api/care/subscriptions/${sub.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (res.ok && json.subscription) {
        setSubscriptions((prev) => prev.map((x) => (x.id === sub.id ? json.subscription : x)));
      }
    } catch (_) {
    } finally {
      setBusyId('');
    }
  }

  async function triggerDeliveryNow(sub) {
    setBusyId(sub.id);
    setFeedback({ type: '', message: '' });
    setRecentOrder(null);
    try {
      const res = await fetch(`/api/care/subscriptions/${sub.id}`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Could not place subscription delivery.' });
      } else {
        if (json.subscription) {
          setSubscriptions((prev) => prev.map((x) => (x.id === sub.id ? json.subscription : x)));
        }
        setRecentOrder(json.order);
        setFeedback({
          type: 'success',
          message: `Delivery order ${json.order?.orderNo || ''} placed and next cycle updated.`,
        });
      }
    } catch (_) {
      setFeedback({ type: 'error', message: 'Network error placing delivery order.' });
    } finally {
      setBusyId('');
    }
  }

  async function removeSubscription(id) {
    setBusyId(id);
    setFeedback({ type: '', message: '' });
    try {
      const res = await fetch(`/api/care/subscriptions/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setSubscriptions((prev) => prev.filter((x) => x.id !== id));
        setFeedback({ type: 'success', message: 'Subscription schedule removed.' });
      }
    } catch (_) {
    } finally {
      setBusyId('');
    }
  }

  if (authLoading) {
    return (
      <div className="py-20 flex justify-center">
        <PillLoader size="lg" label="Loading medicine subscriptions..." />
      </div>
    );
  }

  if (!user) {
    return (
      <CareAuthGate
        title="Sign In for Subscription Orders"
        description="Set automated recurring medicine schedules so chronic care and wellness treatments never run short."
        nextPath="/care/subscriptions"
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
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Subscription Medicine Deliveries</h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Schedule ongoing deliveries on a 15, 30, 45, or 60-day cycle and dispatch early refills whenever you need them.
          </p>
        </div>
      </Reveal>

      <CareNavTabs active="subscriptions" />

      {!user.phone ? (
        <CustomAlert variant="warning">
          Save a contact phone number in <Link href="/account" className="underline font-bold">My Account</Link> before placing one-click subscription deliveries.
        </CustomAlert>
      ) : null}

      {feedback.message ? (
        <CustomAlert variant={feedback.type === 'success' ? 'success' : 'error'}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{feedback.message}</span>
            {recentOrder?.orderNo ? (
              <Link
                href={`/track?orderNo=${encodeURIComponent(recentOrder.orderNo)}`}
                className="font-bold underline"
              >
                Track Order {recentOrder.orderNo}
              </Link>
            ) : null}
          </div>
        </CustomAlert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Schedule Form */}
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Create Recurring Schedule</h2>
            <p className="text-xs text-slate-500 mt-0.5">Choose a medicine, pack quantity, and repeat interval.</p>
          </div>

          <div className="relative">
            <label className="block text-xs font-bold text-slate-700 mb-1">Select Medicine *</label>
            <div className="relative">
              <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={productQuery}
                onChange={(e) => {
                  setProductQuery(e.target.value);
                  setSelectedProduct(null);
                }}
                placeholder="Search medicine name or salt..."
                className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white pl-9 pr-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3da6dd] transition-colors"
              />
            </div>

            {matchingProducts.length > 0 ? (
              <div className="absolute z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg max-h-60 overflow-y-auto">
                {matchingProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => chooseProduct(p)}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs hover:bg-slate-50 border-b border-slate-100 last:border-none"
                  >
                    <div>
                      <span className="font-bold text-slate-900 block">{p.label}</span>
                      {p.genericName ? <span className="text-slate-400">{p.genericName}</span> : null}
                    </div>
                    <span className="font-bold text-[#2b89ba] shrink-0">{formatRs(p.mrp)}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {selectedProduct ? (
            <div className="grid gap-4 sm:grid-cols-2 rounded-lg border border-[#dceebf] bg-[#f8fcf1] p-3">
              <div>
                <CustomSelect
                  label="Pack / Unit"
                  value={selectedUnitId}
                  onChange={setSelectedUnitId}
                  options={(selectedProduct.units || []).map((u) => ({
                    value: u.id,
                    label: `${u.name} (${formatRs(u.price)})`,
                  }))}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Quantity</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={qtyUnits}
                  onChange={(e) => setQtyUnits(e.target.value)}
                  className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#3da6dd]"
                />
              </div>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <CustomSelect
              label="Delivery Frequency"
              value={intervalDays}
              onChange={setIntervalDays}
              options={INTERVAL_OPTIONS}
            />
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Next Delivery Date</label>
              <input
                type="date"
                required
                value={nextDeliveryDate}
                onChange={(e) => setNextDeliveryDate(e.target.value)}
                className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#3da6dd]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Delivery Address *</label>
            <textarea
              rows={2}
              required
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              placeholder="House/Apartment number, street, sector/block, city"
              className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#3da6dd] resize-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <CustomSelect label="Preferred Slot" value={deliverySlot} onChange={setDeliverySlot} options={SLOT_OPTIONS} />
            <CustomSelect label="Payment Method" value={paymentMethod} onChange={setPaymentMethod} options={PAYMENT_OPTIONS} />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#3da6dd] py-2.5 px-4 text-sm font-bold text-white hover:bg-[#2c93c9] disabled:opacity-60 transition-colors"
          >
            <PlusIcon className="w-4 h-4" />
            {submitting ? 'Saving Subscription...' : 'Create Subscription Plan'}
          </button>
        </form>

        {/* Active Subscriptions List */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Your Active & Paused Subscriptions</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pause anytime, adjust your schedule, or send an immediate refill order.
            </p>
          </div>

          {loading ? (
            <div className="py-12 flex justify-center">
              <PillLoader size="md" label="Loading subscriptions..." />
            </div>
          ) : subscriptions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-10 px-6 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800">No subscription plans yet</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Set up a recurring monthly schedule for routine medications so you always stay stocked.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {subscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className="mc-neu-card mc-neu-card-hover rounded-2xl p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{sub.productName}</h3>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold uppercase ${
                            sub.status === 'active'
                              ? 'bg-[#f1f9e6] text-[#5d8722] border border-[#dceebf]'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {sub.qtyUnits} &times; {sub.unitName} &middot; {formatRs(sub.unitPrice * sub.qtyUnits)} per delivery
                      </p>
                    </div>
                    <span className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-bold text-[#2b89ba]">
                      Every {sub.intervalDays} days
                    </span>
                  </div>

                  <div className="grid gap-1 text-xs text-slate-600">
                    <span>
                      <strong>Next Delivery:</strong> {sub.nextDeliveryDate || 'Scheduled'} ({sub.deliverySlot})
                    </span>
                    <span className="truncate">
                      <strong>Address:</strong> {sub.deliveryAddress}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyId === sub.id}
                      onClick={() => setPendingOrderSub(sub)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#8fc33e] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#7ab02d] disabled:opacity-50 transition-colors"
                    >
                      <CheckCircleIcon className="w-3.5 h-3.5" />
                      Order Refill Now
                    </button>
                    <button
                      type="button"
                      disabled={busyId === sub.id}
                      onClick={() => toggleStatus(sub)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      {sub.status === 'active' ? 'Pause Schedule' : 'Resume Schedule'}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === sub.id}
                      onClick={() => setPendingDeleteSub(sub)}
                      aria-label={`Remove subscription for ${sub.productName}`}
                      className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingOrderSub)}
        onClose={() => setPendingOrderSub(null)}
        busy={Boolean(pendingOrderSub && busyId === pendingOrderSub.id)}
        onConfirm={async () => {
          if (!pendingOrderSub) return;
          await triggerDeliveryNow(pendingOrderSub);
          setPendingOrderSub(null);
        }}
        title="Dispatch Refill Order Now?"
        description={
          pendingOrderSub ? (
            <span>
              Place an immediate refill order for <strong>{pendingOrderSub.qtyUnits} &times; {pendingOrderSub.productName}</strong> ({pendingOrderSub.unitName}) totaling <strong>{formatRs(pendingOrderSub.unitPrice * pendingOrderSub.qtyUnits)}</strong> to <strong>{pendingOrderSub.deliveryAddress}</strong>?
            </span>
          ) : ''
        }
        cancelLabel="Cancel"
        confirmLabel="Confirm Order"
        variant="primary"
        icon={<PackageCheckIcon className="w-4 h-4" />}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteSub)}
        onClose={() => setPendingDeleteSub(null)}
        busy={Boolean(pendingDeleteSub && busyId === pendingDeleteSub.id)}
        onConfirm={async () => {
          if (!pendingDeleteSub) return;
          await removeSubscription(pendingDeleteSub.id);
          setPendingDeleteSub(null);
        }}
        title="Remove Subscription Plan?"
        description={
          pendingDeleteSub ? (
            <span>
              Are you sure you want to cancel and remove the recurring delivery schedule for <strong>{pendingDeleteSub.productName}</strong>?
            </span>
          ) : ''
        }
        cancelLabel="Keep Plan"
        confirmLabel="Yes, Remove"
        variant="danger"
        icon={<TrashIcon className="w-4 h-4" />}
      />
    </div>
  );
}
