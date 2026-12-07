export const metadata = {
  title: 'Upload Doctor Prescription',
  description:
    'Upload a clear photo or PDF of your doctor prescription for quick pharmacist review and doorstep delivery.',
  openGraph: {
    title: 'Upload Doctor Prescription | MediesCare Online Pharmacy',
    description:
      'Upload your prescription securely and get verified medicines delivered quickly.',
    images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
  },
};

export default function PrescriptionLayout({ children }) {
  return children;
}
