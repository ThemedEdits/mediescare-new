export const metadata = {
  title: 'Create Customer Account',
  description:
    'Create a free MediesCare Online Pharmacy account to save your delivery details and submit prescriptions quickly.',
  openGraph: {
    title: 'Create Account | MediesCare Online Pharmacy',
    description: 'Sign up once for faster checkouts, order history, and prescription uploads.',
    images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
  },
};

export default function SignupLayout({ children }) {
  return children;
}
