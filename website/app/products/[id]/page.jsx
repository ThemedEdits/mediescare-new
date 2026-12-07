import Link from 'next/link';
import { getProductWithSubstitutes } from '@/lib/db';
import ProductDetailView from '@/components/ProductDetailView';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const detail = await getProductWithSubstitutes(params?.id);
  if (!detail?.product) {
    return {
      title: 'Medicine Not Found',
      description: 'Requested medicine could not be found in MediesCare Online Pharmacy.',
      openGraph: {
        images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
      },
    };
  }
  const p = detail.product;
  const title = `${p.label}${p.genericName ? ` (${p.genericName})` : ''}`;
  const description = `Buy ${p.label}${p.genericName ? ` containing ${p.genericName}` : ''} by ${p.manufacturer || 'MediesCare'}. ${p.inStock ? 'Available in stock' : 'Currently out of stock'} for fast local delivery.`;

  return {
    title,
    description,
    openGraph: {
      title: `${title} | MediesCare Online Pharmacy`,
      description,
      images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: p.label }],
    },
  };
}

export default async function ProductDetailPage({ params }) {
  const detail = await getProductWithSubstitutes(params?.id);
  if (!detail) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Medicine Not Found</h1>
        <p className="text-sm text-slate-500">This item may have been removed from the storefront catalog.</p>
        <Link href="/catalog" className="inline-block rounded-md bg-[#3da6dd] px-5 py-2.5 text-sm font-bold text-white">
          Return to Catalog
        </Link>
      </div>
    );
  }

  return <ProductDetailView product={detail.product} substitutes={detail.substitutes} />;
}
