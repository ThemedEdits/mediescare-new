import Link from 'next/link';
import { Reveal } from '@/components/Reveal';

export const metadata = {
  title: 'Shipping, Return & Prescription Policies',
  description:
    'Read MediesCare Pharmacy Shipping & Delivery Policy, Return & Refund Policy, and Prescription & Medication Safety Policy.',
  openGraph: {
    title: 'Shipping, Return & Prescription Policies | MediesCare Pharmacy',
    description:
      'Complete information on local express delivery timelines, cold-chain handling, eligible medicine returns, and prescription safety rules.',
    images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
  },
};

export default function PoliciesPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-8">
        <div className="space-y-4 border-b border-slate-100 pb-6">
          <div className="space-y-2">
            <span className="inline-block rounded-md bg-[#f1f9e6] px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-[#5d8722]">
              Customer Policies
            </span>
            <h1 className="text-3xl font-extrabold text-slate-900">
              Delivery, Returns & Medication Policies
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              Everything you need to know about doorstep delivery schedules, medicine return eligibility, and prescription dispensing safety at MediesCare.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href="#shipping"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:border-[#3da6dd] hover:text-[#3da6dd] transition-colors"
            >
              Shipping & Delivery Policy
            </a>
            <a
              href="#returns"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:border-[#3da6dd] hover:text-[#3da6dd] transition-colors"
            >
              Return & Refund Policy
            </a>
            <a
              href="#prescription"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:border-[#3da6dd] hover:text-[#3da6dd] transition-colors"
            >
              Prescription & Medication Policy
            </a>
          </div>
        </div>

        {/* Shipping & Delivery */}
        <Reveal>
          <section id="shipping" className="scroll-mt-24 space-y-3">
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#3da6dd]" />
            Shipping & Delivery Policy
          </h2>
          <div className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
            <p>
              <strong>Express & Scheduled Slots:</strong> Local orders offer Express delivery (within 90 minutes during pharmacy operating hours) as well as Same Day Afternoon (1 PM to 5 PM), Evening (5 PM to 9 PM), and Next Morning (9 AM to 1 PM) delivery windows.
            </p>
            <p>
              <strong>Free Delivery Threshold:</strong> Standard local delivery charges are waived automatically once your net basket reaches our free delivery threshold displayed in your cart.
            </p>
            <p>
              <strong>Cold-Chain Protection:</strong> Insulin, biologics, and temperature-sensitive injections are dispatched inside insulated cold-chain pouches with gel packs to maintain potency throughout transit.
            </p>
          </div>
          </section>
        </Reveal>

        <hr className="border-slate-100" />

        {/* Return & Refund */}
        <Reveal delay={60}>
          <section id="returns" className="scroll-mt-24 space-y-3">
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#8fc33e]" />
            Return & Refund Policy
          </h2>
          <div className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
            <p>
              <strong>48-Hour Return Window:</strong> Unopened, seal-intact medicines and healthcare devices may be returned or exchanged within 48 hours of delivery if received damaged, near expiry, or incorrect relative to your confirmed order.
            </p>
            <p>
              <strong>Non-Returnable Healthcare Items:</strong> To guarantee patient safety, temperature-controlled cold-chain items, opened strips or bottles, surgical consumables, and cut-pack tablets cannot be accepted for return once delivered cleanly.
            </p>
            <p>
              <strong>Fast Refunds:</strong> Approved returns for prepaid orders are refunded to your original payment wallet or bank account within 3 to 5 business days, or applied immediately toward a replacement delivery. Call +92 333 3975565 with your order number to initiate a return.
            </p>
          </div>
          </section>
        </Reveal>

        <hr className="border-slate-100" />

        {/* Prescription & Medication Policy */}
        <Reveal delay={120}>
          <section id="prescription" className="scroll-mt-24 space-y-3">
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#3da6dd]" />
            Prescription & Medication Policy
          </h2>
          <div className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
            <p>
              <strong>Valid Doctor Prescription Required:</strong> Prescription-regulated medicines, antibiotics, psychiatric treatments, and controlled therapeutics strictly require a clear photograph or PDF of a valid medical prescription issued by a registered physician.
            </p>
            <p>
              <strong>Pharmacist Verification:</strong> Every uploaded prescription is reviewed by a MediesCare pharmacist before order packing. Our team may reach out by phone or WhatsApp (+92 333 3975565) if dosage instructions are unclear or if a branded equivalent needs approval.
            </p>
            <p>
              <strong>Safe Storage & Expiry Assurance:</strong> Medicines are stored under controlled pharmacy temperatures with strict batch-level expiry monitoring so every product reaches you with generous remaining shelf life.
            </p>
          </div>
          </section>
        </Reveal>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 text-xs font-semibold text-slate-500">
          <div className="flex flex-wrap gap-4">
            <Link href="/privacy-policy" className="text-[#3da6dd] hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-[#3da6dd] hover:underline">
              Terms & Conditions
            </Link>
          </div>
          <Link href="/contact" className="text-[#5d8722] hover:underline">
            Need Assistance? Contact Us
          </Link>
        </div>
      </div>
    </div>
  );
}
