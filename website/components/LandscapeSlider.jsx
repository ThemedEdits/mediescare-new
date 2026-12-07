'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeftIcon, ChevronRightIcon, UploadRxIcon } from './Icons';
import { Reveal } from './Reveal';

const SLIDES = [
  {
    src: '/slider/slide-1.jpg',
    alt: 'MediesCare pharmacy shelves stocked with genuine medicines',
    eyebrow: 'Trusted Care',
    title: 'Genuine Medicines, Delivered Fast to Your Doorstep',
    subtitle: 'Order authentic medications and daily healthcare essentials with dependable local dispatch.',
    ctaLabel: 'Browse Catalog',
    ctaHref: '/catalog',
  },
  {
    src: '/slider/slide-2.jpg',
    alt: 'Well-stocked MediesCare pharmacy shelves and infant nutrition',
    eyebrow: 'Complete Range',
    title: 'Everyday Prescriptions, Baby Care & Wellness',
    subtitle: 'Thousands of healthcare products, baby formulas, and family treatments ready when you need them.',
    ctaLabel: 'Explore Categories',
    ctaHref: '/catalog',
  },
  {
    src: '/slider/slide-3.jpg',
    alt: 'Injectable vials, capsules, and prescription therapeutics',
    eyebrow: 'Pharmacist Support',
    title: 'Upload Your Doctor Prescription in Seconds',
    subtitle: 'Qualified pharmacists carefully review your prescription before packing and express delivery.',
    ctaLabel: 'Upload Prescription',
    ctaHref: '/prescription',
  },
  {
    src: '/slider/slide-4.jpg',
    alt: 'MediesCare wellness supplements, oils, and digestive care products',
    eyebrow: 'Daily Wellness',
    title: 'Nutrition, Supplements & Digestive Care',
    subtitle: 'Trusted health brands, vitamins, and everyday wellness packs delivered straight to your home.',
    ctaLabel: 'Shop Wellness',
    ctaHref: '/catalog?category=Vitamins%20%26%20Nutrition',
  },
  {
    src: '/slider/slide-5.jpg',
    alt: 'Tablets, softgels, and capsules for daily care',
    eyebrow: 'Member Care',
    title: 'Stay On Track With Reminders & Auto-Refills',
    subtitle: 'Set daily medicine reminders, reorder past prescriptions, or track your delivery live.',
    ctaLabel: 'Track Order',
    ctaHref: '/track',
  },
];

export default function LandscapeSlider() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [paused]);

  function prevSlide() {
    setIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  }

  function nextSlide() {
    setIndex((prev) => (prev + 1) % SLIDES.length);
  }

  return (
    <Reveal>
      <section
        className="mx-auto max-w-7xl px-4 pt-5 sm:px-6"
        aria-label="Promotional Pharmacy Banners"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
      <div className="relative h-[220px] sm:h-[310px] md:h-[370px] lg:h-[410px] w-full overflow-hidden rounded-2xl bg-slate-900 shadow-lg">
        {SLIDES.map((slide, idx) => {
          const active = idx === index;
          return (
            <div
              key={slide.src}
              aria-hidden={!active}
              className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                active ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              <img
                src={slide.src}
                alt={slide.alt}
                className={`h-full w-full object-cover object-center transition-transform duration-[4500ms] ease-out ${
                  active ? 'scale-105' : 'scale-100'
                }`}
              />
              {/* Editorial gradient overlay for clean legibility */}
              <div className="absolute inset-0 bg-gradient-to-r from-slate-900/80 via-slate-900/45 to-transparent" />

              <div className="relative z-10 flex h-full max-w-2xl flex-col justify-center px-6 sm:px-12 text-white">
                <span className="inline-flex w-fit items-center rounded-md bg-[#3da6dd]/90 px-3 py-1 text-[11px] font-bold uppercase text-white mb-2.5 sm:mb-3">
                  {slide.eyebrow}
                </span>
                <h1 className="text-xl sm:text-3xl md:text-4xl font-extrabold leading-tight">
                  {slide.title}
                </h1>
                <p className="mt-2 hidden sm:block text-sm md:text-base text-slate-200 max-w-xl leading-relaxed">
                  {slide.subtitle}
                </p>
                <div className="mt-4 sm:mt-6 flex flex-wrap gap-2.5">
                  <Link
                    href={slide.ctaHref}
                    className="inline-flex items-center gap-2 rounded-md bg-[#8fc33e] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md hover:bg-[#7eb031] transition-colors"
                  >
                    {slide.ctaHref === '/prescription' && <UploadRxIcon className="w-4 h-4" />}
                    <span>{slide.ctaLabel}</span>
                  </Link>
                  <Link
                    href="/catalog"
                    className="inline-flex items-center rounded-md bg-white/15 backdrop-blur-xs border border-white/30 px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-white/25 transition-colors"
                  >
                    Explore Medicines
                  </Link>
                </div>
              </div>
            </div>
          );
        })}

        {/* Prev / Next Controls */}
        <button
          type="button"
          onClick={prevSlide}
          aria-label="Previous banner"
          className="absolute left-3 top-1/2 -translate-y-1/2 z-20 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-white/85 text-slate-800 shadow-md hover:bg-white transition-colors"
        >
          <ChevronLeftIcon className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={nextSlide}
          aria-label="Next banner"
          className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-white/85 text-slate-800 shadow-md hover:bg-white transition-colors"
        >
          <ChevronRightIcon className="w-5 h-5" />
        </button>

        {/* Bottom Indicator Dots */}
        <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-full bg-slate-900/40 backdrop-blur-xs px-3 py-1.5">
          {SLIDES.map((s, idx) => (
            <button
              key={s.src}
              type="button"
              onClick={() => setIndex(idx)}
              aria-label={`Show banner ${idx + 1}`}
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === index ? 'w-6 bg-[#8fc33e]' : 'w-2 bg-white/60 hover:bg-white'
              }`}
            />
          ))}
        </div>
      </div>
      </section>
    </Reveal>
  );
}
