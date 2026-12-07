import Link from 'next/link';
import { Reveal } from '@/components/Reveal';

export const metadata = {
  title: 'Privacy Policy',
  description:
    'Read the MediesCare Online Pharmacy Privacy Policy covering how your personal contact details, prescription records, and order information are protected.',
  openGraph: {
    title: 'Privacy Policy | MediesCare Online Pharmacy Store',
    description:
      'Learn how MediesCare Online Pharmacy collects, protects, and handles customer account data, delivery details, and prescription records.',
    images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
  },
};

const POLICY_SECTIONS = [
  {
    title: '1. Information We Collect',
    body: [
      'When you browse MediesCare, place an order, or create a member account, we collect only the details required to dispense and deliver your medicines safely. This includes your full name, phone number, WhatsApp contact number, email address, and delivery address.',
      'For prescription-only medicines or doctor prescription uploads, we securely store the submitted prescription image or PDF along with dispensing notes provided by your ordering request.',
    ],
  },
  {
    title: '2. How We Use Your Data',
    body: [
      'Your contact and address information is used strictly for order confirmation, pharmacist verification, rider dispatch, order tracking updates, medicine reminders, and recurring refill schedules you choose to activate.',
      'We never sell, rent, or trade your health records, contact numbers, or order history to third-party advertisers or data brokers.',
    ],
  },
  {
    title: '3. Prescription Confidentiality',
    body: [
      'Uploaded prescriptions and medication preferences are reviewed exclusively by qualified dispensing staff at MediesCare Pharmacy. Access to medical notes is restricted to staff fulfilling and verifying your order.',
    ],
  },
  {
    title: '4. Cookies & Sign-In Sessions',
    body: [
      'We use essential session cookies and browser storage to preserve your shopping cart items, keep you signed into your member account securely, and remember delivery preferences.',
      'If you choose Sign In with Google, we receive only your basic profile name, verified email address, and avatar to identify your MediesCare account.',
    ],
  },
  {
    title: '5. Your Rights & Support',
    body: [
      'You can view and update your saved phone numbers and delivery addresses at any time from your My Account page. To request removal of stored prescription records or account assistance, contact our helpline at +92 333 3975565.',
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-8">
        <div className="space-y-2 border-b border-slate-100 pb-6">
          <span className="inline-block rounded-md bg-[#eef8fe] px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-[#2b89ba]">
            Legal & Trust
          </span>
          <h1 className="text-3xl font-extrabold text-slate-900">Privacy Policy</h1>
          <p className="text-sm text-slate-500">
            Last updated: 2026. Committed to protecting your medical confidentiality and personal data.
          </p>
        </div>

        <div className="space-y-6 text-sm text-slate-700 leading-relaxed">
          {POLICY_SECTIONS.map((section, idx) => (
            <Reveal key={section.title} delay={Math.min(idx * 45, 180)}>
              <section className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900">{section.title}</h2>
                {section.body.map((para, pIdx) => (
                  <p key={pIdx}>{para}</p>
                ))}
              </section>
            </Reveal>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 text-xs font-semibold text-slate-500">
          <div className="flex flex-wrap gap-4">
            <Link href="/terms" className="text-[#3da6dd] hover:underline">
              Terms & Conditions
            </Link>
            <Link href="/policies" className="text-[#3da6dd] hover:underline">
              Shipping, Returns & Prescription Policies
            </Link>
          </div>
          <Link href="/contact" className="text-[#5d8722] hover:underline">
            Questions? Contact Support
          </Link>
        </div>
      </div>
    </div>
  );
}
