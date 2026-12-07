import { Suspense } from 'react';
import TrackOrderClient from '@/components/TrackOrderClient';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Track Your Order',
  description:
    'Check real-time order verification, packing, and local courier dispatch status at MediesCare Online Pharmacy.',
  openGraph: {
    title: 'Track Your Order | MediesCare Online Pharmacy',
    description:
      'Enter your tracking ID or phone number to view live order and prescription verification progress.',
    images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
  },
};

export default function TrackPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-4xl px-4 py-12 text-sm text-slate-500">Loading order tracker...</div>}>
      <TrackOrderClient />
    </Suspense>
  );
}
