'use client';

import Link from 'next/link';
import { SmileyThumbsUpIcon } from '@/components/Icons';

const CARE_TABS = [
  { href: '/care/reminders', key: 'reminders', label: 'Medicine Reminders' },
  { href: '/care/refills', key: 'refills', label: 'Quick Refill Orders' },
  { href: '/care/subscriptions', key: 'subscriptions', label: 'Subscription Deliveries' },
];

export function CareNavTabs({ active }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4">
      {CARE_TABS.map((tab) => {
        const isCurrent = active === tab.key;
        return (
          <Link
            key={tab.key}
            href={tab.href}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              isCurrent
                ? 'bg-[#3da6dd] text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-[#3da6dd] hover:text-[#3da6dd]'
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
      <Link
        href="/account"
        className="ml-auto text-xs font-semibold text-slate-500 hover:text-[#3da6dd] transition-colors"
      >
        Back to My Account
      </Link>
    </div>
  );
}

export function CareAuthGate({ title, description, nextPath }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-lg text-center space-y-5">
        <div className="mx-auto flex justify-center py-1">
          <SmileyThumbsUpIcon className="w-24 h-16" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
          <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link
            href={`/login?next=${encodeURIComponent(nextPath)}`}
            className="flex-1 rounded-xl bg-[#3da6dd] py-3 text-sm font-bold text-white shadow-xs hover:bg-[#2c93c9] transition-colors"
          >
            Log In
          </Link>
          <Link
            href={`/signup?next=${encodeURIComponent(nextPath)}`}
            className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Create Account
          </Link>
        </div>
      </div>
    </div>
  );
}
