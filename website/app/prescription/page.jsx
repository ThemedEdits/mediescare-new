'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import { PillLoader } from '@/components/PillLoader';
import { ConfirmDialog, CustomAlert, CustomSelect } from '@/components/ui/CustomControls';
import { Reveal } from '@/components/Reveal';
import { CheckCircleIcon, FileCheckIcon, SmileyThumbsUpIcon, TrashIcon, UploadRxIcon } from '@/components/Icons';

const SLOT_OPTIONS = [
  { value: 'Express (Within 90 mins)', label: 'Express (Within 90 mins)' },
  { value: 'Same Day Afternoon (1 PM - 5 PM)', label: 'Same Day Afternoon (1 PM - 5 PM)' },
  { value: 'Evening Slot (5 PM - 9 PM)', label: 'Evening Slot (5 PM - 9 PM)' },
  { value: 'Next Morning (9 AM - 1 PM)', label: 'Next Morning (9 AM - 1 PM)' },
];

export default function PrescriptionUploadPage() {
  const { user, loading: authLoading } = useAuth();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliverySlot, setDeliverySlot] = useState('Express (Within 90 mins)');
  const [pharmacistNotes, setPharmacistNotes] = useState('');
  const [fileData, setFileData] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [confirmRemoveFileOpen, setConfirmRemoveFileOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedOrder, setSubmittedOrder] = useState(null);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.fullName || '');
      setCustomerPhone((prev) => prev || user.phone || user.whatsappPhone || '');
      setDeliveryAddress((prev) => prev || [user.deliveryAddress, user.area, user.city].filter(Boolean).join(', '));
    }
  }, [user]);

  function handleFileChange(e) {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'application/pdf'].includes(file.type)) {
      setError('Please upload a PNG, JPG, WebP image or PDF document.');
      return;
    }
    if (file.size > 2_000_000) {
      setError('File is too large. Maximum prescription file size is 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFileData(String(reader.result || ''));
      setFileName(file.name);
      setFileType(file.type);
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!fileData) {
      setError('Please upload a clear photo or PDF of your prescription.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/prescriptions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          deliveryAddress,
          deliverySlot,
          pharmacistNotes,
          rxImageData: fileData,
          rxFilename: fileName,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not submit prescription.');
      } else {
        setSubmittedOrder(json);
      }
    } catch (_) {
      setError('Network error while uploading prescription.');
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading) {
    return (
      <div className="py-20 flex justify-center">
        <PillLoader size="lg" label="Loading prescription upload..." />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-lg text-center space-y-5">
          <div className="mx-auto flex justify-center py-1">
            <SmileyThumbsUpIcon className="w-24 h-16" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-slate-900">Sign In to Upload Prescription</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              You can browse and place regular medicine orders as a guest, while doctor prescription uploads require a verified Mediescare account for patient safety and pharmacist follow-up.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href="/login?next=/prescription"
              className="flex-1 rounded-xl bg-[#3da6dd] py-3 text-sm font-bold text-white shadow-xs hover:bg-[#2c93c9] transition-colors"
            >
              Log In
            </Link>
            <Link
              href="/signup?next=/prescription"
              className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (submittedOrder) {
    const o = submittedOrder.order;
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-3xl border border-medical-100 bg-white p-8 shadow-lg text-center space-y-5">
          <div className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#f1f9e6] text-[#8fc33e]">
            <CheckCircleIcon className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Prescription Sent to Pharmacist Desk</h1>
          <p className="text-sm text-slate-600">
            Your prescription has been received by the MediesCare pharmacy team. A qualified pharmacist will verify it, confirm your items and total, and arrange doorstep delivery.
          </p>
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-sm space-y-1">
            <div><span className="text-slate-500">Order Tracking ID:</span> <strong className="font-mono text-[#3da6dd]">{o.orderNo}</strong></div>
            <div><span className="text-slate-500">Status:</span> <strong className="text-amber-700">Under Review (Pharmacist)</strong></div>
            <div><span className="text-slate-500">Phone:</span> <strong>{o.customerPhone}</strong></div>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {submittedOrder.whatsappUrl && (
              <a
                href={submittedOrder.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-[#8fc33e] px-5 py-3 text-sm font-bold text-white hover:bg-[#7eb031]"
              >
                Send Confirmation via WhatsApp
              </a>
            )}
            <Link
              href={`/track?q=${encodeURIComponent(o.orderNo)}`}
              className="rounded-xl bg-[#3da6dd] px-5 py-3 text-sm font-bold text-white hover:bg-[#2c93c9]"
            >
              Track Verification Status
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <Reveal>
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Upload Your Doctor&apos;s Prescription</h1>
          <p className="text-sm text-slate-600">
            Attach a photo or PDF of your prescription. Your saved profile details are pre-filled below.
          </p>
        </div>
      </Reveal>

      <form onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">
        {error && <CustomAlert variant="error">{error}</CustomAlert>}

        <div>
          <label className="block text-sm font-bold text-slate-900 mb-2">
            Prescription File (PNG, JPG, WebP, or PDF up to 2 MB) *
          </label>
          <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#3da6dd]/60 bg-brand-50/40 px-6 py-8 text-center cursor-pointer hover:bg-brand-50 transition">
            <UploadRxIcon className="w-10 h-10 text-[#3da6dd] mb-2" />
            <span className="text-sm font-bold text-slate-800">
              {fileName ? `Selected: ${fileName}` : 'Tap to choose prescription photo or PDF'}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {fileData && (
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center gap-3">
              {fileType === 'application/pdf' ? (
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <FileCheckIcon className="w-5 h-5 text-[#8fc33e]" />
                  <span>PDF Ready: {fileName}</span>
                </div>
              ) : (
                <img src={fileData} alt="Prescription preview" className="h-24 w-24 rounded-lg object-cover border border-slate-200" />
              )}
              <button
                type="button"
                onClick={() => setConfirmRemoveFileOpen(true)}
                className="ml-auto text-xs font-semibold text-rose-600 hover:underline"
              >
                Remove file
              </button>
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Patient / Contact Name *</label>
            <input
              type="text"
              required
              maxLength={120}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Muhammad Usman"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#3da6dd] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Phone / WhatsApp Number *</label>
            <input
              type="tel"
              required
              maxLength={32}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="03001234567"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#3da6dd] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Delivery Address *</label>
            <input
              type="text"
              required
              maxLength={400}
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              placeholder="House / Flat #, Street, Block / Sector, City"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#3da6dd] focus:outline-none"
            />
          </div>
          <div>
            <CustomSelect
              label="Preferred Delivery Slot"
              value={deliverySlot}
              onChange={setDeliverySlot}
              options={SLOT_OPTIONS}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Optional Pharmacist Notes</label>
          <textarea
            rows={3}
            maxLength={400}
            value={pharmacistNotes}
            onChange={(e) => setPharmacistNotes(e.target.value)}
            placeholder="Specify if you want full course or specific days supply, or prefer economical generic substitutes..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#3da6dd] focus:outline-none"
          />
        </div>

        {submitting ? (
          <div className="py-2 flex justify-center">
            <PillLoader size="md" label="Sending prescription to pharmacist desk..." />
          </div>
        ) : (
          <button
            type="submit"
            className="w-full rounded-md bg-[#8fc33e] py-3.5 text-sm font-bold text-white shadow-md hover:bg-[#7eb031] transition"
          >
            Submit Prescription for Verification
          </button>
        )}
      </form>

      <ConfirmDialog
        open={confirmRemoveFileOpen}
        onClose={() => setConfirmRemoveFileOpen(false)}
        onConfirm={() => {
          setFileData('');
          setFileName('');
          setFileType('');
          setConfirmRemoveFileOpen(false);
        }}
        title="Remove Uploaded Prescription?"
        description={
          fileName ? (
            <span>
              Are you sure you want to remove <strong>{fileName}</strong> from your prescription upload?
            </span>
          ) : 'Are you sure you want to clear the attached prescription file?'
        }
        cancelLabel="Keep File"
        confirmLabel="Remove File"
        variant="danger"
        icon={<TrashIcon className="w-4 h-4" />}
      />
    </div>
  );
}
