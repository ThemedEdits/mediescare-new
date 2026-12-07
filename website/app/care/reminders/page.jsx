'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthContext';
import { PillLoader } from '@/components/PillLoader';
import { CareAuthGate, CareNavTabs } from '@/components/CareNavTabs';
import { ConfirmDialog, CustomAlert, CustomSelect } from '@/components/ui/CustomControls';
import { Reveal } from '@/components/Reveal';
import { CheckCircleIcon, PillIcon, PlusIcon, TrashIcon } from '@/components/Icons';

const FREQUENCY_OPTIONS = [
  { value: 'Daily', label: 'Once Daily' },
  { value: 'Twice Daily', label: 'Twice Daily (Morning & Night)' },
  { value: 'Three Times Daily', label: 'Three Times Daily' },
  { value: 'Weekly', label: 'Weekly' },
  { value: 'Monthly', label: 'Monthly Refill Alert' },
];

export default function MedicineRemindersPage() {
  const { user, loading: authLoading } = useAuth();
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [catalogProducts, setCatalogProducts] = useState([]);

  const [medicineName, setMedicineName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState('Daily');
  const [scheduleTime, setScheduleTime] = useState('09:00');
  const [nextRefillDate, setNextRefillDate] = useState('');
  const [notes, setNotes] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [pendingDeleteReminder, setPendingDeleteReminder] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  async function loadReminders() {
    setLoading(true);
    try {
      const res = await fetch('/api/care/reminders', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok) setReminders(data.reminders || []);
    } catch (_) {
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!user) return;
    loadReminders();
    fetch('/api/catalog', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setCatalogProducts(d.products || []))
      .catch(() => {});
  }, [user]);

  const suggestions = medicineName.trim().length >= 2
    ? catalogProducts
        .filter((p) =>
          `${p.label} ${p.genericName || ''}`.toLowerCase().includes(medicineName.trim().toLowerCase())
        )
        .slice(0, 6)
    : [];

  async function handleCreate(e) {
    e.preventDefault();
    setFeedback({ type: '', message: '' });
    if (!medicineName.trim()) {
      setFeedback({ type: 'error', message: 'Please enter the medicine name.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/care/reminders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          medicineName,
          dosage,
          frequency,
          scheduleTime,
          nextRefillDate,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Could not save reminder.' });
      } else {
        setReminders((prev) => [json.reminder, ...prev]);
        setMedicineName('');
        setDosage('');
        setNotes('');
        setNextRefillDate('');
        setFeedback({ type: 'success', message: 'Medicine reminder saved to your care schedule.' });
      }
    } catch (_) {
      setFeedback({ type: 'error', message: 'Network error while saving reminder.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleReminder(item) {
    setBusyId(item.id);
    setFeedback({ type: '', message: '' });
    try {
      const res = await fetch(`/api/care/reminders/${item.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ active: !item.active }),
      });
      const json = await res.json();
      if (res.ok && json.reminder) {
        setReminders((prev) => prev.map((r) => (r.id === item.id ? json.reminder : r)));
      }
    } catch (_) {
    } finally {
      setBusyId('');
    }
  }

  async function removeReminder(id) {
    setBusyId(id);
    setFeedback({ type: '', message: '' });
    try {
      const res = await fetch(`/api/care/reminders/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setReminders((prev) => prev.filter((r) => r.id !== id));
        setFeedback({ type: 'success', message: 'Reminder removed from your schedule.' });
      }
    } catch (_) {
    } finally {
      setBusyId('');
    }
  }

  if (authLoading) {
    return (
      <div className="py-20 flex justify-center">
        <PillLoader size="lg" label="Loading medicine reminders..." />
      </div>
    );
  }

  if (!user) {
    return (
      <CareAuthGate
        title="Sign In for Medicine Reminders"
        description="Save daily dosage schedules and refill alert dates tied safely to your personal MediesCare member account."
        nextPath="/care/reminders"
      />
    );
  }

  const activeCount = reminders.filter((r) => r.active).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      <Reveal>
        <div className="space-y-1.5">
          <span className="inline-block rounded-md bg-[#eef8fe] px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-[#2b89ba]">
            Member Care Hub
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Medicine Reminders</h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Keep track of your regular prescriptions, dosage timings, and upcoming refill dates in one organized schedule.
          </p>
        </div>
      </Reveal>

      <CareNavTabs active="reminders" />

      {feedback.message ? (
        <CustomAlert variant={feedback.type === 'success' ? 'success' : 'error'}>
          {feedback.message}
        </CustomAlert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Create Reminder Form */}
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
        >
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Add a New Reminder</h2>
            <p className="text-xs text-slate-500 mt-0.5">Schedule dosage alerts and refill dates for yourself or family.</p>
          </div>

          <div className="relative">
            <label className="block text-xs font-bold text-slate-700 mb-1">Medicine Name *</label>
            <input
              type="text"
              required
              value={medicineName}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
              onChange={(e) => {
                setMedicineName(e.target.value);
                setShowSuggestions(true);
              }}
              placeholder="e.g. Panadol Extra 500mg or Glucophage"
              className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3da6dd] transition-colors"
            />
            {showSuggestions && suggestions.length > 0 ? (
              <div className="absolute z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg overflow-hidden">
                {suggestions.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setMedicineName(p.label);
                      setShowSuggestions(false);
                    }}
                    className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs hover:bg-slate-50 transition-colors"
                  >
                    <span className="font-semibold text-slate-800">{p.label}</span>
                    {p.genericName ? <span className="text-slate-400 truncate max-w-[140px]">{p.genericName}</span> : null}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Dosage / Strength</label>
              <input
                type="text"
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
                placeholder="e.g. 1 tablet after breakfast"
                className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3da6dd] transition-colors"
              />
            </div>

            <div>
              <CustomSelect
                label="Frequency"
                value={frequency}
                onChange={setFrequency}
                options={FREQUENCY_OPTIONS}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Reminder Time</label>
              <input
                type="time"
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
                className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#3da6dd] transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Next Refill Date</label>
              <input
                type="date"
                value={nextRefillDate}
                onChange={(e) => setNextRefillDate(e.target.value)}
                className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#3da6dd] transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Care Notes (Optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Take with water, store away from heat..."
              className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-[#3da6dd] transition-colors resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#8fc33e] py-2.5 px-4 text-sm font-bold text-white hover:bg-[#7ab02d] disabled:opacity-60 transition-colors"
          >
            <PlusIcon className="w-4 h-4" />
            {submitting ? 'Saving Reminder...' : 'Save Medicine Reminder'}
          </button>
        </form>

        {/* Reminders List */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Your Saved Reminders</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeCount} active reminder{activeCount === 1 ? '' : 's'} in your schedule
              </p>
            </div>
            <Link
              href="/care/subscriptions"
              className="text-xs font-bold text-[#3da6dd] hover:text-[#2b89ba] transition-colors"
            >
              Auto-deliver medicines instead
            </Link>
          </div>

          {loading ? (
            <div className="py-12 flex justify-center">
              <PillLoader size="md" label="Loading schedule..." />
            </div>
          ) : reminders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-10 px-6 text-center space-y-2">
              <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#3da6dd] border border-slate-200">
                <PillIcon className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-800">No medicine reminders yet</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Add your first daily dose or monthly refill reminder using the form on this page.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reminders.map((item) => (
                <div
                  key={item.id}
                  className={`mc-neu-card mc-neu-card-hover rounded-2xl p-4 transition-opacity ${
                    item.active ? '' : 'opacity-75'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{item.medicineName}</h3>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            item.active
                              ? 'bg-[#f1f9e6] text-[#5d8722] border border-[#dceebf]'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {item.active ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span className="font-semibold text-[#2b89ba]">{item.frequency}</span>
                        <span>Time: {item.scheduleTime || '09:00'}</span>
                        {item.dosage ? <span>Dose: {item.dosage}</span> : null}
                        {item.nextRefillDate ? (
                          <span className="font-medium text-slate-700">Refill Date: {item.nextRefillDate}</span>
                        ) : null}
                      </div>
                      {item.notes ? <p className="text-xs text-slate-500 pt-0.5">{item.notes}</p> : null}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => toggleReminder(item)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                          item.active
                            ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            : 'border-[#8fc33e] bg-[#f1f9e6] text-[#5d8722] hover:bg-[#e5f5cf]'
                        }`}
                      >
                        <CheckCircleIcon className="w-3.5 h-3.5" />
                        {item.active ? 'Pause' : 'Resume'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => setPendingDeleteReminder(item)}
                        title="Delete reminder"
                        aria-label={`Delete reminder for ${item.medicineName}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDeleteReminder)}
        onClose={() => setPendingDeleteReminder(null)}
        busy={Boolean(pendingDeleteReminder && busyId === pendingDeleteReminder.id)}
        onConfirm={async () => {
          if (!pendingDeleteReminder) return;
          const targetId = pendingDeleteReminder.id;
          await removeReminder(targetId);
          setPendingDeleteReminder(null);
        }}
        title="Delete Medicine Reminder?"
        description={
          pendingDeleteReminder ? (
            <span>
              Are you sure you want to delete your reminder for <strong>{pendingDeleteReminder.medicineName}</strong>?
            </span>
          ) : ''
        }
        cancelLabel="Cancel"
        confirmLabel="Delete Reminder"
        variant="danger"
        icon={<TrashIcon className="w-4 h-4" />}
      />
    </div>
  );
}
