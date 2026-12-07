export const metadata = {
  title: 'My Profile & Past Orders',
  description:
    'Manage your saved delivery details and review your complete order history at MediesCare Online Pharmacy.',
  openGraph: {
    title: 'My Account | MediesCare Online Pharmacy',
    description: 'View past pharmacy orders, track deliveries, and update saved contact details.',
    images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
  },
};

export default function AccountLayout({ children }) {
  return children;
}
