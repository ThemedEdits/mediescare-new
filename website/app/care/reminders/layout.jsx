export const metadata = {
  title: 'Medicine Reminders',
  description:
    'Set daily, twice-daily, weekly, or monthly medicine dosage and refill reminders inside your MediesCare member account.',
  openGraph: {
    title: 'Medicine Reminders | MediesCare Online Pharmacy Store',
    description:
      'Set daily, twice-daily, weekly, or monthly medicine dosage and refill reminders inside your MediesCare member account.',
    images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
  },
};

export default function RemindersLayout({ children }) {
  return children;
}
