'use client';

import { useState } from 'react';
import { PillLoader } from '@/components/PillLoader';
import { CustomAlert } from '@/components/ui/CustomControls';
import { CheckCircleIcon, MapPinIcon, PhoneIcon, WhatsappIcon } from '@/components/Icons';
import { Reveal } from '@/components/Reveal';

export function ContactClient({ address }) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedId, setSubmittedId] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ firstName, lastName, email, phone, message }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Please check your message details and try again.');
      } else {
        setSubmittedId(json.id || 'SUBMITTED');
        setFirstName('');
        setLastName('');
        setEmail('');
        setPhone('');
        setMessage('');
      }
    } catch (_) {
      setError('Network error while sending your message. Please try again or reach us on WhatsApp.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-12 items-start">
        {/* Left Info Column matching attached reference layout in MediesCare branding */}
        <Reveal className="lg:col-span-5 space-y-7 pt-2">
          <div className="space-y-4">
            <span className="inline-block text-xs font-bold uppercase tracking-wider text-[#3da6dd]">
              Contact
            </span>

            <h1 className="text-3xl sm:text-[42px] font-extrabold tracking-tight text-slate-900 leading-[1.12]">
              How can we help you today?
            </h1>

            <p className="text-base text-slate-600 leading-relaxed max-w-md">
              Our pharmacy care team is just a message or call away for prescriptions, medicine availability, and delivery support.
            </p>
          </div>

          <div className="space-y-5 pt-2">
            <a
              href="https://wa.me/923333975565"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-4 rounded-xl p-1.5 -m-1.5 hover:bg-slate-100/70 transition-colors"
            >
              <WhatsappIcon className="w-7 h-7 shrink-0 text-[#3da6dd]" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">WhatsApp:</p>
                <p className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-[#3da6dd] transition-colors">
                  +92 333 3975565
                </p>
              </div>
            </a>

            <a
              href="tel:+923333975565"
              className="group flex items-center gap-4 rounded-xl p-1.5 -m-1.5 hover:bg-slate-100/70 transition-colors"
            >
              <PhoneIcon className="w-7 h-7 shrink-0 text-[#3da6dd]" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">Phone:</p>
                <p className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-[#3da6dd] transition-colors">
                  +92 333 3975565
                </p>
              </div>
            </a>

            <div className="flex items-start gap-4 p-1.5 -m-1.5">
              <MapPinIcon className="w-7 h-7 shrink-0 text-[#3da6dd] mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">Location:</p>
                <p className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                  {address}
                </p>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Right Contact Form Card */}
        <Reveal delay={80} className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-sm">
            {submittedId ? (
              <div className="py-10 text-center space-y-4">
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
                  <h2 className="text-xl font-extrabold text-slate-900">Inquiry Sent to Pharmacy Desk</h2>
                  <p className="text-sm text-slate-600 max-w-md mx-auto">
                    Your inquiry has been delivered to our pharmacy support team. We will respond shortly on your phone, WhatsApp, or email.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubmittedId('')}
                  className="rounded-lg border border-slate-200 bg-white px-5 py-2 text-xs font-bold text-slate-700 hover:border-[#3da6dd] hover:text-[#3da6dd] transition-colors"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error ? <CustomAlert variant="error">{error}</CustomAlert> : null}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">First name*</label>
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="First name"
                      className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3da6dd] transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Last name*</label>
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Last name"
                      className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3da6dd] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Email*</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter email address"
                    className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3da6dd] transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Phone number*</label>
                  <div className="flex rounded-lg border-[1.5px] border-slate-200 bg-white overflow-hidden focus-within:border-[#3da6dd] transition-colors">
                    <span className="inline-flex items-center px-3 bg-slate-50 border-r border-slate-200 text-xs font-bold text-slate-600 shrink-0">
                      +92
                    </span>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="333 3975565"
                      className="w-full bg-transparent px-3.5 py-2.5 text-sm text-slate-900 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Message*</label>
                  <textarea
                    rows={5}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Enter a question, prescription query, feedback, or delivery inquiry..."
                    className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#3da6dd] transition-colors resize-none"
                  />
                </div>

                <div className="pt-1 flex items-center gap-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center rounded-lg bg-[#3da6dd] px-6 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#2c93c9] disabled:opacity-60 transition-colors"
                  >
                    {submitting ? 'Sending...' : 'Submit'}
                  </button>
                  {submitting ? <PillLoader size="sm" label="" /> : null}
                </div>
              </form>
            )}
          </div>
        </Reveal>
      </div>
    </div>
  );
}
