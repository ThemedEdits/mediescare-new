import { getCatalog } from '@/lib/db';
import { ContactClient } from '@/components/ContactClient';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Contact Us',
  description:
    'Contact MediesCare Online Pharmacy by WhatsApp (+92 333 3975565), phone, or online inquiry form for medicine questions, prescription help, and order support.',
  openGraph: {
    title: 'Contact Us | MediesCare Online Pharmacy Store',
    description:
      'Reach MediesCare Online Pharmacy by WhatsApp, phone, or message form for prescription queries and delivery support.',
    images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
  },
};

export default async function ContactPage() {
  const { pharmacy } = await getCatalog({});
  const address = pharmacy?.address || 'Main Commercial Market, Lahore, Pakistan';
  return <ContactClient address={address} />;
}
