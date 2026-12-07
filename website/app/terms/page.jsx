import Link from 'next/link';
import { Reveal } from '@/components/Reveal';

export const metadata = {
  title: 'Terms & Conditions',
  description:
    'Review the Terms and Conditions governing online medicine orders, pharmacist verification, pricing, and deliveries at MediesCare Pharmacy.',
  openGraph: {
    title: 'Terms & Conditions | MediesCare Online Pharmacy Store',
    description:
      'Review the Terms and Conditions governing online medicine orders, pharmacist verification, pricing, and deliveries at MediesCare Pharmacy.',
    images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
  },
};

const TERMS_SECTIONS = [
  {
    title: '1. Acceptance of Terms',
    body: [
      'By browsing, creating an account, uploading a prescription, or placing an order on MediesCare Online Pharmacy Store, you agree to comply with these Terms & Conditions and all applicable pharmacy dispensing regulations.',
    ],
  },
  {
    title: '2. Product Authenticity & Medical Disclaimer',
    body: [
      'MediesCare dispenses genuine pharmaceutical products sourced through authorized manufacturers and distributors. Product descriptions, pack sizes, and health information displayed online are for informational purposes and do not replace professional advice from a physician or pharmacist.',
    ],
  },
  {
    title: '3. Prescription Orders & Pharmacist Review',
    body: [
      'Items marked as Prescription Required cannot be dispatched until verified against a valid medical prescription. Our pharmacist team reserves the right to contact you for clarification, adjust quantities per clinical safety guidelines, or decline incomplete orders.',
    ],
  },
  {
    title: '4. Pricing, Discounts & Availability',
    body: [
      'All prices are displayed in Pakistani Rupees (Rs) including applicable maximum retail pricing and promotional discounts shown at checkout. While stock status is updated regularly, rare simultaneous demand may occasionally require substitute options or partial fulfillment after customer confirmation.',
    ],
  },
  {
    title: '5. Order Cancellation & Communication',
    body: [
      'Orders may be cancelled prior to rider dispatch by calling or messaging our support line at +92 333 3975565 with your order number. Once dispatched, cancellations remain subject to our Return & Refund Policy.',
    ],
  },
  {
    title: '6. Account Responsibility',
    body: [
      'Members using Medicine Reminders, Refill Orders, or Subscription Deliveries are responsible for keeping their contact number and delivery address accurate and reviewing all scheduled quantities carefully.',
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-8">
        <div className="space-y-2 border-b border-slate-100 pb-6">
          <span className="inline-block rounded-md bg-[#eef8fe] px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-[#2b89ba]">
            Legal & Trust
          </span>
          <h1 className="text-3xl font-extrabold text-slate-900">Terms & Conditions</h1>
          <p className="text-sm text-slate-500">
            Clear service terms for ordering medicines, healthcare supplies, and doorstep delivery through MediesCare.
          </p>
        </div>

        <div className="space-y-6 text-sm text-slate-700 leading-relaxed">
          {TERMS_SECTIONS.map((section, idx) => (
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
            <Link href="/privacy-policy" className="text-[#3da6dd] hover:underline">
              Privacy Policy
            </Link>
            <Link href="/policies" className="text-[#3da6dd] hover:underline">
              Shipping, Returns & Prescription Policies
            </Link>
          </div>
          <Link href="/contact" className="text-[#5d8722] hover:underline">
            Need Help? Contact Us
          </Link>
        </div>
      </div>
    </div>
  );
}
