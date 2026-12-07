export const metadata = {
  title: 'Log In to Your Account',
  description:
    'Log in to your MediesCare Online Pharmacy account to upload doctor prescriptions, track orders, and manage saved delivery addresses.',
  openGraph: {
    title: 'Log In | MediesCare Online Pharmacy',
    description: 'Access your saved delivery details, past orders, and prescription uploads.',
    images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
  },
};

export default function LoginLayout({ children }) {
  return children;
}
