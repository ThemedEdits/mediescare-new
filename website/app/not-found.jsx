import Link from 'next/link';

export const metadata = {
  title: '404 Page Not Found',
  description: 'The requested page could not be found on MediesCare Online Pharmacy.',
  openGraph: {
    title: '404 Page Not Found | MediesCare Online Pharmacy',
    description: 'The requested page could not be found on MediesCare Online Pharmacy.',
    images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
  },
};

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
      <img
        src="/assets/notfound.svg"
        alt="Page not found"
        className="mb-6 h-36 w-auto select-none"
      />

      <span className="inline-flex items-center rounded-md bg-[#f1f9e6] px-3 py-1 text-xs font-bold text-[#74a12c] mb-3">
        Error 404
      </span>

      <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900">
        Page Not Found
      </h1>

      <p className="mt-3 max-w-md text-sm sm:text-base text-slate-600 leading-relaxed">
        The page or medicine link you are looking for may have moved, expired, or is no longer available.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3 w-full sm:w-auto">
        <Link
          href="/"
          className="w-full sm:w-auto rounded-md bg-[#3da6dd] px-6 py-3 text-sm font-bold text-white shadow-xs hover:bg-[#2c93c9] transition-colors"
        >
          Back to Home
        </Link>
        <Link
          href="/catalog"
          className="w-full sm:w-auto rounded-md border border-[#8fc33e] bg-white px-6 py-3 text-sm font-bold text-[#74a12c] hover:bg-[#f1f9e6] transition-colors"
        >
          Browse Medicines
        </Link>
      </div>
    </div>
  );
}
