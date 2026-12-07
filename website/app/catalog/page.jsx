import { Suspense } from 'react';
import { getCatalog } from '@/lib/db';
import CatalogBrowser from '@/components/CatalogBrowser';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Browse Medicines Catalog',
  description:
    'Search genuine medicines by brand name, generic salt formula, dosage form, and manufacturer at MediesCare Online Pharmacy.',
  openGraph: {
    title: 'Browse Medicines Catalog | MediesCare Online Pharmacy',
    description:
      'Filter verified medicines, supplements, baby care, and health devices by salt, manufacturer, price, and stock availability.',
    images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
  },
};

export default async function CatalogPage() {
  const catalog = await getCatalog({});

  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">Loading pharmacy catalog...</div>}>
      <CatalogBrowser initialCatalog={catalog} />
    </Suspense>
  );
}
