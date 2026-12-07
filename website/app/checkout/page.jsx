'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/components/CartContext';
import { useAuth } from '@/components/AuthContext';
import { useBodyScrollLock } from '@/lib/scrollLock';
import { PillLoader } from '@/components/PillLoader';
import { ConfirmDialog, CustomAlert, CustomSelect } from '@/components/ui/CustomControls';
import { Reveal } from '@/components/Reveal';
import { formatRs } from '@/lib/validate';
import { CheckCircleIcon, LockIcon, OrderConfirmIcon, UploadRxIcon, WhatsappIcon } from '@/components/Icons';

const CHECKOUT_STEPS = [
  { id: 1, label: 'Details & Payment' },
  { id: 2, label: 'Review Order' },
  { id: 3, label: 'Confirmation' },
];

function CheckoutStepper({ currentStep = 1 }) {
  return (
    <nav aria-label="Checkout progress" className="pt-2">
      <ol className="flex items-center justify-between gap-2 sm:gap-4">
        {CHECKOUT_STEPS.map((st, idx) => {
          const isCompleted = currentStep > st.id;
          const isActive = currentStep === st.id;
          return (
            <li key={st.id} className={`flex items-center gap-2 sm:gap-3 ${idx < CHECKOUT_STEPS.length - 1 ? 'flex-1' : 'shrink-0'}`}>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full text-xs sm:text-sm font-bold transition-colors duration-200 ${
                    isCompleted
                      ? 'bg-[#8fc33e] text-white'
                      : isActive
                        ? 'bg-[#3da6dd] text-white shadow-xs'
                        : 'border border-slate-300 bg-white text-slate-500'
                  }`}
                >
                  {isCompleted ? <CheckCircleIcon className="w-4 h-4 text-white" /> : st.id}
                </span>
                <span
                  className={`text-xs sm:text-sm font-bold transition-colors ${
                    isActive || isCompleted ? 'text-slate-900' : 'text-slate-500'
                  } ${isActive ? 'inline' : 'hidden xs:inline sm:inline'}`}
                >
                  {st.label}
                </span>
              </div>
              {idx < CHECKOUT_STEPS.length - 1 && (
                <div
                  className={`h-px flex-1 transition-colors duration-200 ${
                    isCompleted ? 'bg-[#8fc33e]' : 'bg-slate-200'
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

const PAYMENT_OPTIONS = [
  { id: 'cod', icon: '/payment/cod.png', label: 'Cash on Delivery (COD)', sub: 'Pay in cash when our pharmacy rider delivers your medicines' },
  { id: 'easypaisa', icon: '/payment/easypaisa.png', label: 'Easypaisa Mobile Wallet', sub: 'Instant transfer via Easypaisa mobile account' },
  { id: 'jazzcash', icon: '/payment/jazzcash.png', label: 'JazzCash Mobile Wallet', sub: 'Instant transfer via JazzCash mobile account' },
  { id: 'card', icon: '/payment/bank.png', label: 'Card / Online Bank Transfer', sub: 'Visa, Mastercard, or Raast/IBFT transfer' },
];

const SLOT_OPTIONS = [
  { value: 'Express (Within 90 mins)', label: 'Express (Within 90 mins)' },
  { value: 'Same Day Afternoon (1 PM - 5 PM)', label: 'Same Day Afternoon (1 PM - 5 PM)' },
  { value: 'Evening Slot (5 PM - 9 PM)', label: 'Evening Slot (5 PM - 9 PM)' },
  { value: 'Next Morning (9 AM - 1 PM)', label: 'Next Morning (9 AM - 1 PM)' },
];

export default function CheckoutPage() {
  const { items, subtotal, discount, deliveryFee, total, hasRxItem, clearCart } = useCart();
  const { user } = useAuth();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryArea, setDeliveryArea] = useState('');
  const [deliveryCity, setDeliveryCity] = useState('Lahore');
  const [deliverySlot, setDeliverySlot] = useState('Express (Within 90 mins)');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [paymentRef, setPaymentRef] = useState('');

  const [rxImageData, setRxImageData] = useState('');
  const [rxFilename, setRxFilename] = useState('');
  const [step, setStep] = useState(1);
  const [confirmOrderOpen, setConfirmOrderOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [failStateMessage, setFailStateMessage] = useState('');
  const [placedResult, setPlacedResult] = useState(null);

  useBodyScrollLock(submitting);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.fullName || '');
      setCustomerPhone((prev) => prev || user.phone || '');
      setWhatsappPhone((prev) => prev || user.whatsappPhone || '');
      setDeliveryAddress((prev) => prev || user.deliveryAddress || '');
      setDeliveryArea((prev) => prev || user.area || '');
      if (user.city) setDeliveryCity((prev) => (prev === 'Lahore' || !prev ? user.city : prev));
    }
  }, [user]);

  function handleRxUpload(e) {
    setError('');
    if (!user) {
      setError('Please log in or create an account to attach a prescription.');
      return;
    }
    const f = e.target.files?.[0];
    if (!f) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'application/pdf'].includes(f.type)) {
      setError('Unsupported prescription format. Use PNG, JPG, WebP, or PDF.');
      return;
    }
    if (f.size > 2_000_000) {
      setError('Prescription file must be smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setRxImageData(String(reader.result || ''));
      setRxFilename(f.name);
    };
    reader.readAsDataURL(f);
  }

  function goToReviewStep(e) {
    e.preventDefault();
    setError('');
    if (!items.length) {
      setError('Your cart is empty.');
      return;
    }
    if (hasRxItem && !user) {
      setError('Please sign in first to attach your doctor prescription for Rx items.');
      return;
    }
    if (hasRxItem && !rxImageData) {
      setError('Please attach a doctor prescription photo or PDF for Rx medicines in your cart.');
      return;
    }
    setStep(2);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  async function executePlaceOrder() {
    setConfirmOrderOpen(false);
    setError('');
    if (!items.length) {
      setError('Your cart is empty.');
      return;
    }
    if (hasRxItem && !user) {
      setError('Please sign in first to attach your doctor prescription for Rx items.');
      return;
    }
    if (hasRxItem && !rxImageData) {
      setError('Please attach a doctor prescription photo or PDF for Rx medicines in your cart.');
      return;
    }

    setFailStateMessage('');
    setSubmitting(true);
    try {
      const minCycle = new Promise((resolve) => setTimeout(resolve, 3400));
      const reqPromise = fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          whatsappPhone: whatsappPhone || customerPhone,
          deliveryAddress,
          deliveryArea,
          deliveryCity,
          deliverySlot,
          deliveryNotes,
          paymentMethod,
          paymentRef,
          rxImageData: rxImageData || undefined,
          rxFilename: rxFilename || undefined,
          lines: items.map((x) => ({ productId: x.productId, unitId: x.unitId, qtyUnits: x.qtyUnits })),
        }),
      }).then(async (res) => ({ ok: res.ok, json: await res.json() }));

      const [result] = await Promise.all([reqPromise, minCycle]);
      if (!result.ok) {
        setFailStateMessage(result.json?.error || 'Could not place your order.');
      } else {
        setPlacedResult(result.json);
        clearCart();
      }
    } catch (_) {
      await new Promise((resolve) => setTimeout(resolve, 1600));
      setFailStateMessage('Network error submitting your order.');
    } finally {
      setSubmitting(false);
    }
  }

  if (placedResult) {
    const o = placedResult.order;
    return (
      <div className="mx-auto max-w-2xl px-4 pt-8 pb-24 sm:py-12 sm:px-6 space-y-8">
        <CheckoutStepper currentStep={3} />
        <div className="mc-modal-pop rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-lg text-center space-y-5">
          <div className="mx-auto flex h-20 w-20 items-center justify-center">
            <svg viewBox="0 0 80 80" className="h-20 w-20" fill="none" aria-hidden="true">
              <circle
                cx="40"
                cy="40"
                r="34"
                stroke="#8fc33e"
                strokeWidth="4.5"
                strokeLinecap="round"
                className="mc-result-circle-draw"
              />
              <path
                d="M25 41 L35 51 L56 29"
                stroke="#8fc33e"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="mc-result-mark-draw"
              />
            </svg>
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-extrabold text-slate-900">Order Confirmed</h1>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Your order <strong className="font-mono text-[#3da6dd]">{o.orderNo}</strong> has been received by MediesCare Pharmacy and is queued for fulfillment.
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-left text-sm divide-y divide-slate-200/70">
            <div className="flex items-center justify-between gap-4 py-2 first:pt-0">
              <span className="text-xs sm:text-sm text-slate-500 shrink-0">Order Tracking ID</span>
              <strong className="font-mono text-xs sm:text-sm text-slate-900 text-right">{o.orderNo}</strong>
            </div>
            <div className="flex items-center justify-between gap-4 py-2">
              <span className="text-xs sm:text-sm text-slate-500 shrink-0">Status</span>
              <strong className="text-xs sm:text-sm text-[#3da6dd] text-right">
                {o.status === 'under_review' ? 'Under Pharmacist Review' : 'Placed'}
              </strong>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-4 py-2">
              <span className="text-xs sm:text-sm text-slate-500 shrink-0">Delivery Slot</span>
              <strong className="text-xs sm:text-sm text-slate-900 sm:text-right">{o.deliverySlot}</strong>
            </div>
            <div className="flex items-center justify-between gap-4 py-2">
              <span className="text-xs sm:text-sm text-slate-500 shrink-0">Payment</span>
              <strong className="text-xs sm:text-sm uppercase text-slate-900 text-right">{o.paymentMethod}</strong>
            </div>
            <div className="flex items-center justify-between gap-4 pt-2.5">
              <span className="font-bold text-slate-800">Total Payable</span>
              <strong className="text-base font-extrabold text-slate-900">{formatRs(o.total)}</strong>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
            {placedResult.whatsappUrl && (
              <a
                href={placedResult.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#8fc33e] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#7eb031] transition-colors"
              >
                <WhatsappIcon className="w-4 h-4 shrink-0" />
                <span>Confirm on WhatsApp</span>
              </a>
            )}
            <Link
              href={`/track?q=${encodeURIComponent(o.orderNo)}`}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-lg bg-[#3da6dd] px-5 py-3 text-sm font-bold text-white hover:bg-[#2c93c9] transition-colors"
            >
              Track Order Status
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (failStateMessage) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <div className="mc-modal-pop rounded-2xl border border-slate-200 bg-white p-8 shadow-lg text-center space-y-5">
          <div className="mx-auto flex h-20 w-20 items-center justify-center">
            <svg viewBox="0 0 80 80" className="h-20 w-20" fill="none" aria-hidden="true">
              <circle
                cx="40"
                cy="40"
                r="34"
                stroke="#e11d48"
                strokeWidth="4.5"
                strokeLinecap="round"
                className="mc-result-circle-draw"
              />
              <path
                d="M28 28 L52 52"
                stroke="#e11d48"
                strokeWidth="5"
                strokeLinecap="round"
                className="mc-result-mark-draw"
              />
              <path
                d="M52 28 L28 52"
                stroke="#e11d48"
                strokeWidth="5"
                strokeLinecap="round"
                className="mc-result-mark-draw"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Order Could Not Be Placed</h1>
          <p className="text-sm text-rose-600 font-medium">{failStateMessage}</p>
          <button
            type="button"
            onClick={() => {
              setError(failStateMessage);
              setFailStateMessage('');
            }}
            className="rounded-md bg-[#3da6dd] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#2c93c9] transition-colors"
          >
            Review Details &amp; Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Your Pharmacy Cart is Empty</h1>
        <p className="text-sm text-slate-500">Add medicines to your cart or upload a prescription to order.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/catalog" className="rounded-xl bg-[#3da6dd] px-5 py-2.5 text-sm font-bold text-white">Browse Catalog</Link>
          <Link href="/prescription" className="rounded-xl bg-[#8fc33e] px-5 py-2.5 text-sm font-bold text-white">Upload Prescription</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      {submitting && (
        <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-white/90 backdrop-blur-sm gap-3">
          <PillLoader size="lg" label="MediesCare" cycle={true} />
          <p className="text-xs font-semibold text-slate-500">Confirming your order...</p>
        </div>
      )}
      <Reveal>
        <div className="space-y-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Secure Checkout</h1>
            <p className="text-sm text-slate-600 mt-1">Review your delivery address and preferred payment method below.</p>
          </div>
          <CheckoutStepper currentStep={step} />
        </div>
      </Reveal>

      {error && <CustomAlert variant="error">{error}</CustomAlert>}

      {step === 2 ? (
        <div className="grid gap-8 lg:grid-cols-12 items-start">
          <div className="lg:col-span-7 space-y-5">
            {/* Review Contact & Delivery Card */}
            <div className="mc-neu-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">Contact &amp; Delivery Details</h2>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-bold text-[#3da6dd] hover:underline"
                >
                  Edit Details
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 text-sm">
                <div>
                  <span className="block text-xs font-semibold text-slate-400">Recipient Name</span>
                  <span className="font-bold text-slate-900">{customerName}</span>
                </div>
                <div>
                  <span className="block text-xs font-semibold text-slate-400">Contact / WhatsApp</span>
                  <span className="font-bold text-slate-900">
                    {customerPhone}{whatsappPhone && whatsappPhone !== customerPhone ? ` / ${whatsappPhone}` : ''}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="block text-xs font-semibold text-slate-400">Delivery Address</span>
                  <span className="font-semibold text-slate-800">
                    {[deliveryAddress, deliveryArea, deliveryCity].filter(Boolean).join(', ')}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-semibold text-slate-400">Delivery Slot</span>
                  <span className="font-semibold text-slate-800">{deliverySlot}</span>
                </div>
                {deliveryNotes ? (
                  <div>
                    <span className="block text-xs font-semibold text-slate-400">Delivery Notes</span>
                    <span className="font-semibold text-slate-800">{deliveryNotes}</span>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Review Payment & Prescription Card */}
            <div className="mc-neu-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">Payment &amp; Verification</h2>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-bold text-[#3da6dd] hover:underline"
                >
                  Change Payment
                </button>
              </div>
              {(() => {
                const chosenPayment = PAYMENT_OPTIONS.find((o) => o.id === paymentMethod) || PAYMENT_OPTIONS[0];
                return (
                  <div className="flex items-center gap-3.5 rounded-xl border border-[#cfeafb] bg-[#eef8fe]/50 p-3.5">
                    <img
                      src={chosenPayment.icon}
                      alt=""
                      aria-hidden="true"
                      style={{ filter: 'brightness(0) saturate(100%) invert(56%) sepia(67%) saturate(663%) hue-rotate(165deg) brightness(93%) contrast(89%)' }}
                      className="h-7 w-9 shrink-0 object-contain"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">{chosenPayment.label}</p>
                      <p className="text-xs text-slate-500">{chosenPayment.sub}</p>
                    </div>
                  </div>
                );
              })()}
              {paymentRef ? (
                <p className="text-xs text-slate-600">
                  <strong>Transaction Reference:</strong> {paymentRef}
                </p>
              ) : null}
              {hasRxItem && rxFilename ? (
                <p className="text-xs font-semibold text-[#5d8722]">
                  Prescription attached: {rxFilename}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mc-neu-card lg:col-span-5 rounded-2xl p-6 space-y-4 sticky top-36">
            <h2 className="text-base font-bold text-slate-900">Order Review ({items.length} items)</h2>
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {items.map((item) => {
                const lineGross = item.unitPrice * item.qtyUnits;
                const lineNet = lineGross - Math.round((lineGross * (item.discountPercent || 0)) / 100);
                return (
                  <div key={`${item.productId}-${item.unitId}`} className="py-2.5 flex justify-between gap-3 text-sm">
                    <div>
                      <div className="font-semibold text-slate-900">{item.label}</div>
                      <div className="text-xs text-slate-500">{item.qtyUnits} x {item.unitName}</div>
                    </div>
                    <div className="font-bold text-slate-900">{formatRs(lineNet)}</div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatRs(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#8fc33e] font-semibold">
                  <span>Discounts</span>
                  <span>-{formatRs(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Delivery Fee</span>
                <span>{deliveryFee === 0 ? 'Free' : formatRs(deliveryFee)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-lg font-extrabold text-slate-900">
                <span>Total Payable</span>
                <span>{formatRs(total)}</span>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmOrderOpen(true)}
                className="w-full rounded-md bg-[#8fc33e] py-3.5 text-sm font-bold text-white shadow-md hover:bg-[#7eb031] transition"
              >
                {`Place Order (${formatRs(total)})`}
              </button>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full rounded-md border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                Back to Edit Details
              </button>
            </div>
          </div>
        </div>
      ) : (
      <form onSubmit={goToReviewStep} className="grid gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">
              1. Contact &amp; Delivery Address
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Recipient full name"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#3da6dd] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Contact Phone *</label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="03001234567"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#3da6dd] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">WhatsApp Number (if different)</label>
                <input
                  type="tel"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="Same as contact phone"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#3da6dd] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">City</label>
                <input
                  type="text"
                  value={deliveryCity}
                  onChange={(e) => setDeliveryCity(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#3da6dd] focus:outline-none"
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Street Address *</label>
                <input
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="House #, Street #, Block / Society"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#3da6dd] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Area / Sector</label>
                <input
                  type="text"
                  value={deliveryArea}
                  onChange={(e) => setDeliveryArea(e.target.value)}
                  placeholder="e.g. Gulberg III"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#3da6dd] focus:outline-none"
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <CustomSelect
                label="Delivery Time Slot"
                value={deliverySlot}
                onChange={setDeliverySlot}
                options={SLOT_OPTIONS}
              />
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Delivery Instructions (Optional)</label>
                <input
                  type="text"
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="Call on arrival at gate..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#3da6dd] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {hasRxItem && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-6 space-y-3">
              <CustomAlert variant="warning" title="Prescription Attachment Required *">
                Your cart contains Rx-only medicine(s). Attach your doctor prescription photo or PDF so our pharmacist can approve and pack your order.
              </CustomAlert>

              {!user ? (
                <div className="rounded-xl border border-amber-200 bg-white p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <LockIcon className="w-4 h-4 text-[#3da6dd]" />
                    <span>Sign in required to attach prescriptions</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Your cart items stay saved automatically. Please log in or create an account to upload your prescription.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href="/login?next=/checkout"
                      className="rounded-xl bg-[#3da6dd] px-4 py-2 text-xs font-bold text-white hover:bg-[#2c93c9]"
                    >
                      Log In
                    </Link>
                    <Link
                      href="/signup?next=/checkout"
                      className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Create Account
                    </Link>
                  </div>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-amber-400 bg-white px-4 py-4 text-xs font-bold text-amber-900 cursor-pointer hover:bg-amber-50">
                  <UploadRxIcon className="w-4 h-4 text-amber-700" />
                  <span>{rxFilename ? `Attached: ${rxFilename}` : 'Choose Prescription Image or PDF (< 2 MB)'}</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={handleRxUpload} className="hidden" />
                </label>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">2. Payment Method</h2>
            <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-1">
              {PAYMENT_OPTIONS.map((opt) => {
                const selected = paymentMethod === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={`flex items-center gap-3.5 sm:gap-4 cursor-pointer rounded-xl border-[1.5px] px-4 py-3.5 transition-all duration-200 ${
                      selected
                        ? 'border-[#3da6dd] bg-[#eef8fe]/45 ring-1 ring-[#3da6dd]/25'
                        : 'border-slate-300/90 bg-white hover:border-slate-400'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={opt.id}
                      checked={selected}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="sr-only"
                    />
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-200 ${
                        selected ? 'border-[#3da6dd]' : 'border-slate-400'
                      }`}
                    >
                      <span
                        className={`h-2.5 w-2.5 rounded-full bg-[#3da6dd] transition-transform duration-200 ${
                          selected ? 'scale-100' : 'scale-0'
                        }`}
                      />
                    </span>

                    <img
                      src={opt.icon}
                      alt=""
                      aria-hidden="true"
                      style={
                        selected
                          ? { filter: 'brightness(0) saturate(100%) invert(56%) sepia(67%) saturate(663%) hue-rotate(165deg) brightness(93%) contrast(89%)' }
                          : { filter: 'brightness(0) opacity(0.68)' }
                      }
                      className="h-7 w-9 shrink-0 object-contain transition-[filter] duration-200"
                    />

                    <div className="min-w-0 flex-1">
                      <span className={`block text-sm font-bold leading-snug transition-colors duration-200 ${selected ? 'text-slate-900' : 'text-slate-800'}`}>
                        {opt.label}
                      </span>
                      <p className="mt-0.5 text-xs text-slate-500 leading-snug">{opt.sub}</p>
                    </div>
                  </label>
                );
              })}
            </div>
            {paymentMethod !== 'cod' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Transaction / Reference ID (Optional at order placement)
                </label>
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="e.g. TID / Reference #"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#3da6dd] focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>

        <div className="mc-neu-card lg:col-span-5 rounded-2xl p-6 space-y-4 sticky top-36">
          <h2 className="text-base font-bold text-slate-900">Order Summary ({items.length} items)</h2>
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {items.map((item) => {
              const lineGross = item.unitPrice * item.qtyUnits;
              const lineNet = lineGross - Math.round((lineGross * (item.discountPercent || 0)) / 100);
              return (
                <div key={`${item.productId}-${item.unitId}`} className="py-2.5 flex justify-between gap-3 text-sm">
                  <div>
                    <div className="font-semibold text-slate-900">{item.label}</div>
                    <div className="text-xs text-slate-500">{item.qtyUnits} x {item.unitName}</div>
                  </div>
                  <div className="font-bold text-slate-900">{formatRs(lineNet)}</div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-3 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatRs(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-[#8fc33e] font-semibold">
                <span>Discounts</span>
                <span>-{formatRs(discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Delivery Fee</span>
              <span>{deliveryFee === 0 ? 'Free' : formatRs(deliveryFee)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-lg font-extrabold text-slate-900">
              <span>Total</span>
              <span>{formatRs(total)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={hasRxItem && !user}
            className="w-full rounded-md bg-[#3da6dd] py-3.5 text-sm font-bold text-white shadow-md hover:bg-[#2c93c9] disabled:opacity-50 transition"
          >
            Review Order ({formatRs(total)})
          </button>
          <p className="text-center text-xs text-slate-500">
            Next step lets you verify every item, address, and payment method before confirming.
          </p>
        </div>
      </form>
      )}

      <ConfirmDialog
        open={confirmOrderOpen}
        onClose={() => setConfirmOrderOpen(false)}
        busy={submitting}
        onConfirm={executePlaceOrder}
        title="Place Your Order Now?"
        description={
          <span>
            Confirm placing this order of <strong>{formatRs(total)}</strong> for delivery to <strong>{[deliveryAddress, deliveryCity].filter(Boolean).join(', ')}</strong> ({deliverySlot})?
          </span>
        }
        cancelLabel="Review Again"
        confirmLabel="Yes, Place Order"
        variant="primary"
        bareIcon
        icon={<OrderConfirmIcon className="w-14 h-14 text-[#3da6dd]" />}
      />
    </div>
  );
}
