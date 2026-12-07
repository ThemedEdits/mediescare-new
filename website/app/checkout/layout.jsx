export const metadata = {
  title: 'Secure Checkout',
  description:
    'Complete your medicine order with Cash on Delivery, Easypaisa, JazzCash, or online bank payment and instant WhatsApp confirmation.',
  openGraph: {
    title: 'Secure Checkout | MediesCare Online Pharmacy',
    description:
      'Fast local pharmacy checkout with flexible delivery slots and payment options.',
    images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
  },
};

export default function CheckoutLayout({ children }) {
  return children;
}
