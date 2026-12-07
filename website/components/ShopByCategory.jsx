import Link from 'next/link';
import { ChevronRightIcon } from './Icons';
import { Reveal } from './Reveal';

function getCategoryVisual(name = '') {
  const n = String(name || '').toLowerCase();
  if (n.includes('antibiotic')) {
    return {
      src: '/categories/antibiotics.png',
      description: 'Targeted prescription treatments for bacterial infections',
    };
  }
  if (n.includes('cardiac') || n.includes('heart') || n.includes('cardio')) {
    return {
      src: '/categories/cardiac.png',
      description: 'Daily heart health, blood pressure, and cholesterol care',
    };
  }
  if (n.includes('pain') || n.includes('relief') || n.includes('analgesic') || n.includes('fever')) {
    return {
      src: '/categories/pain-relief.png',
      description: 'Fast relief for everyday aches, fever, and discomfort',
    };
  }
  if (n.includes('surgical') || n.includes('device') || n.includes('equipment') || n.includes('instrument')) {
    return {
      src: '/categories/surgical-devices.png',
      description: 'Trusted home monitoring tools and medical supplies',
    };
  }
  if (n.includes('vitamin') || n.includes('supplement') || n.includes('nutrition')) {
    return {
      src: '/assets/mediescare-logo.svg',
      description: 'Daily immunity boosters, multivitamins, and nutrition',
    };
  }
  if (n.includes('baby') || n.includes('mother')) {
    return {
      src: '/assets/mediescare-logo.svg',
      description: 'Gentle essentials crafted for mothers and little ones',
    };
  }
  return {
    src: '/assets/mediescare-logo.svg',
    description: 'Authentic pharmacy essentials and healthcare treatments',
  };
}

export default function ShopByCategory({ categories = [] }) {
  const normalized = (categories || [])
    .map((c) => (typeof c === 'string' ? c : c?.name))
    .filter(Boolean);

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-6">
      <Reveal>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200/80 pb-4">
          <div>
            <span className="inline-block text-xs font-extrabold uppercase text-[#8fc33e] mb-1">
              Health Essentials
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Shop by Category
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-1">
              Find trusted treatments, daily wellness, and medical supplies organized for quick browsing.
            </p>
          </div>
          <Link
            href="/catalog"
            className="inline-flex items-center gap-1 text-sm font-bold text-[#3da6dd] hover:text-[#2a8cc0] transition-colors shrink-0"
          >
            <span>View all</span>
            <ChevronRightIcon className="w-4 h-4" />
          </Link>
        </div>
      </Reveal>

      {normalized.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">
            Product categories are currently being updated. Please check back shortly.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {normalized.map((name, idx) => {
            const visual = getCategoryVisual(name);
            return (
              <Reveal key={name} delay={(idx % 3) * 55} className="h-full">
                <Link
                  href={`/catalog?category=${encodeURIComponent(name)}`}
                  className="mc-neu-card mc-neu-card-hover group flex h-full items-center gap-4 rounded-2xl !border-[1.5px] !border-transparent p-4 sm:p-5 transition-[border-color,box-shadow] duration-200 hover:!border-[#3da6dd]/70"
                >
                  <div className="flex h-24 w-24 sm:h-28 sm:w-28 shrink-0 items-center justify-center bg-transparent overflow-hidden">
                    <img
                      src={visual.src}
                      alt={name}
                      className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                      {name}
                    </h3>
                    <p className="mt-1 text-xs sm:text-[13px] text-slate-500 leading-relaxed line-clamp-2">
                      {visual.description}
                    </p>
                    <span className="mt-2.5 inline-flex items-center gap-1 text-xs sm:text-[13px] font-bold text-[#3da6dd]">
                      <span>Explore now</span>
                      <ChevronRightIcon className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      )}
    </section>
  );
}
