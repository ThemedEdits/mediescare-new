import Link from 'next/link';
import { formatWhatsappNumber } from '@/lib/validate';
import { Reveal } from './Reveal';
import {
  CustomerCareIcon,
  ExternalBoxArrowIcon,
  FacebookCircleIcon,
  InstagramCircleIcon,
  MapPinIcon,
  PhoneIcon,
  WhatsappIcon,
} from './Icons';

const PATIENT_LINKS = [
  { href: '/prescription', label: 'Upload Doctor Prescription' },
  { href: '/track', label: 'Track Order Status' },
  { href: '/care/reminders', label: 'Medicine Reminders' },
  { href: '/care/refills', label: 'Quick Refill Orders' },
  { href: '/care/subscriptions', label: 'Subscription Deliveries' },
  { href: '/contact', label: 'Contact Us & Support' },
];

export default function Footer({ pharmacy, categories = [] }) {
  const normalizedCategories = (categories || [])
    .map((c) => (typeof c === 'string' ? c : c?.name))
    .filter(Boolean);

  const phoneDisplay = '+92 333 3975565';
  const waNum = '923333975565';
  const waHref = `https://wa.me/${waNum}?text=${encodeURIComponent('Hello MediesCare Pharmacy, I would like to inquire about medicines.')}`;

  return (
    <footer className="mt-16 w-full bg-white text-slate-700 rounded-t-[28px] sm:rounded-t-[36px] shadow-[0_-10px_35px_-5px_rgba(15,23,42,0.1)] border-t border-slate-100">
      <div className="mx-auto max-w-7xl px-6 pt-12 pb-24 sm:px-8">
        {/* 4-Column Responsive Grid with Natural Vertical Expansion & Desktop Dividers */}
        <div className="grid grid-cols-1 gap-y-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-y-0">
          {/* Column 1: Clickable Brand Logo + Subtitle */}
          <div className="flex flex-col items-center justify-center lg:border-r lg:border-slate-200 lg:pr-8">
            <Reveal delay={0}>
              <Link
                href="/"
                className="group inline-flex flex-col items-center text-center focus:outline-none"
                aria-label="Go to MediesCare homepage"
              >
                <img
                  src="/assets/mediescare-logo.svg"
                  alt="MediesCare Pharmacy"
                  className="h-20 sm:h-24 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                />
                <span className="mt-2.5 text-lg font-extrabold text-slate-900 group-hover:text-[#3da6dd] transition-colors">
                  Pharmacy Store
                </span>
              </Link>
            </Reveal>
          </div>

          {/* Column 2: Categories (grows vertically without clipping or overlapping) */}
          <div className="sm:border-l sm:border-slate-200 sm:pl-8 lg:border-l-0 lg:border-r lg:border-slate-200 lg:px-8">
            <Reveal delay={60}>
              <h3 className="text-sm font-extrabold text-slate-900 mb-4">Categories</h3>
              {normalizedCategories.length > 0 ? (
                <ul className="space-y-2.5">
                  {normalizedCategories.map((cat) => (
                    <li key={cat}>
                      <Link
                        href={`/catalog?category=${encodeURIComponent(cat)}`}
                        className="group flex items-center justify-between gap-3 text-sm text-slate-600 hover:text-[#3da6dd] transition-colors"
                      >
                        <span className="truncate">{cat}</span>
                        <ExternalBoxArrowIcon className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#3da6dd] shrink-0 transition-colors" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500 leading-relaxed">
                  Health categories are being updated shortly.
                </p>
              )}
            </Reveal>
          </div>

          {/* Column 3: Patient Services */}
          <div className="lg:border-r lg:border-slate-200 lg:px-8">
            <Reveal delay={120}>
              <h3 className="text-sm font-extrabold text-slate-900 mb-4">Patient Services</h3>
              <ul className="space-y-2.5">
                {PATIENT_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="group flex items-center justify-between gap-3 text-sm text-slate-600 hover:text-[#3da6dd] transition-colors"
                    >
                      <span className="truncate">{item.label}</span>
                      <ExternalBoxArrowIcon className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#3da6dd] shrink-0 transition-colors" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          {/* Column 4: Branch & Helpline */}
          <div className="sm:border-l sm:border-slate-200 sm:pl-8 lg:border-l-0 lg:pl-8">
            <Reveal delay={180}>
              <h3 className="text-sm font-extrabold text-slate-900 mb-4">Branch &amp; Helpline</h3>
              <div className="space-y-3 text-sm text-slate-600">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-[22px] items-center shrink-0">
                    <MapPinIcon className="w-4 h-4 text-[#8fc33e]" />
                  </span>
                  <span className="leading-[22px]">
                    {pharmacy?.address || 'Main Commercial Market, Lahore, Pakistan'}
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-[22px] items-center shrink-0">
                    <PhoneIcon className="w-4 h-4 text-[#3da6dd]" />
                  </span>
                  <a
                    href={`tel:${String(phoneDisplay).replace(/[^+\d]/g, '')}`}
                    className="leading-[22px] hover:text-[#3da6dd] transition-colors"
                  >
                    {phoneDisplay}
                  </a>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-[22px] items-center shrink-0">
                    <CustomerCareIcon className="w-4 h-4 text-[#8fc33e]" />
                  </span>
                  <Link
                    href="/contact"
                    className="leading-[22px] font-semibold hover:text-[#3da6dd] transition-colors"
                  >
                    Contact Us
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </div>

        {/* Bottom Divider & Legal / Policy / Social Row */}
        <Reveal delay={100}>
          <div className="mt-10 border-t border-slate-200 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2 text-xs sm:text-sm font-bold text-slate-700">
            <Link href="/privacy-policy" className="hover:text-[#3da6dd] transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-[#3da6dd] transition-colors">
              Terms &amp; Conditions
            </Link>
            <Link href="/policies" className="hover:text-[#3da6dd] transition-colors">
              Shipping &amp; Returns
            </Link>
            <Link href="/policies#prescription" className="hover:text-[#3da6dd] transition-colors">
              Prescription Policy
            </Link>
          </div>

          <div className="flex items-center justify-center gap-3.5 shrink-0">
            <a
              href="https://www.facebook.com"
              target="_blank"
              rel="noreferrer"
              aria-label="MediesCare on Facebook"
              className="text-slate-900 hover:text-[#3da6dd] transition-colors"
            >
              <FacebookCircleIcon className="w-6 h-6" />
            </a>
            <a
              href="https://www.instagram.com"
              target="_blank"
              rel="noreferrer"
              aria-label="MediesCare on Instagram"
              className="text-slate-900 hover:text-[#3da6dd] transition-colors"
            >
              <InstagramCircleIcon className="w-6 h-6" />
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              aria-label="Contact MediesCare on WhatsApp"
              className="text-slate-900 hover:text-[#25D366] transition-colors"
            >
              <WhatsappIcon className="w-6 h-6" />
            </a>
          </div>
        </div>
        </Reveal>
      </div>
    </footer>
  );
}
