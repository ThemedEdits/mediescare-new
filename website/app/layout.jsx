import './globals.css';
import { getCatalog } from '@/lib/db';
import StorefrontShell from '@/components/StorefrontShell';

const SITE_URL = 'https://mediescare-store.vercel.app';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'MediesCare Online Pharmacy | Genuine Medicines & Fast Local Delivery',
    template: '%s | MediesCare Online Pharmacy',
  },
  description:
    'Order authentic prescription medicines, OTC pain relief, vitamins, baby care, and healthcare devices from MediesCare Online Pharmacy with pharmacist verification and express doorstep delivery.',
  keywords: [
    'MediesCare Online Pharmacy',
    'online pharmacy Pakistan',
    'buy genuine medicines online',
    'upload doctor prescription',
    'fast medicine delivery',
    'healthcare products',
    'vitamins and supplements',
  ],
  openGraph: {
    type: 'website',
    siteName: 'MediesCare Online Pharmacy',
    title: 'MediesCare Online Pharmacy | Genuine Medicines & Fast Local Delivery',
    description:
      'Shop verified medicines, upload prescriptions for pharmacist review, and get fast doorstep delivery from MediesCare Pharmacy.',
    url: SITE_URL,
    images: [
      {
        url: '/og-preview.jpg',
        width: 1080,
        height: 1080,
        alt: 'MediesCare Online Pharmacy Store',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MediesCare Online Pharmacy | Genuine Medicines & Fast Local Delivery',
    description:
      'Order authentic medicines online, upload prescriptions safely, and track live doorstep delivery.',
    images: ['/og-preview.jpg'],
  },
};

export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }) {
  const { pharmacy, categories, products } = await getCatalog({});
  const navProducts = (products || []).map((p) => ({
    id: p.id,
    label: p.label,
    brandName: p.brandName,
    genericName: p.genericName || '',
    category: p.category || 'General Medicines',
    form: p.form || 'Standard',
    manufacturer: p.manufacturer || 'Standard Pharma',
    inStock: Boolean(p.inStock),
    availableQty: Number(p.availableQty || 0),
    mrp: Number(p.mrp || 0),
  }));

  return (
    <html lang="en">
      <head>
        <link rel="icon" type="image/png" href="/mediescare-icons/favicon-96x96.png" sizes="96x96" />
        <link rel="icon" type="image/svg+xml" href="/mediescare-icons/favicon.svg" />
        <link rel="shortcut icon" href="/mediescare-icons/favicon.ico" />
        <link rel="apple-touch-icon" sizes="180x180" href="/mediescare-icons/apple-touch-icon.png" />
        <meta name="apple-mobile-web-app-title" content="MediesCare" />
        <link rel="manifest" href="/mediescare-icons/site.webmanifest" />
      </head>
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <StorefrontShell pharmacy={pharmacy} categories={categories} navProducts={navProducts}>
          {children}
        </StorefrontShell>
      </body>
    </html>
  );
}
