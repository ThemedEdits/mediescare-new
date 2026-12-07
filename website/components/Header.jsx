'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCart } from './CartContext';
import { useAuth } from './AuthContext';
import { useBodyScrollLock } from '@/lib/scrollLock';
import { formatRs, getProductSlug } from '@/lib/validate';
import { ConfirmDialog } from './ui/CustomControls';
import { buildCategorizedMatches, SearchResultsPanel } from './SearchResultsPanel';
import {
  CartSolidIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  CustomerCareIcon,
  LogoutIcon,
  MedicineReminderIcon,
  MenuIcon,
  PackageCheckIcon,
  QuickRefillIcon,
  RxSolidIcon,
  SearchIcon,
  SubscriptionOrdersIcon,
  TrackOrderSolidIcon,
  UploadRxIcon,
  UserIcon,
  UserSolidIcon,
} from './Icons';

const MEMBER_ONLY_ROUTES = ['/account', '/care', '/prescription'];

function buildCategoryHierarchy(categories = [], navProducts = []) {
  const byCategory = new Map();

  for (const cat of categories || []) {
    const name = typeof cat === 'string' ? cat : cat?.name;
    if (!name) continue;
    byCategory.set(name, {
      name,
      count: typeof cat === 'object' ? (cat.count || 0) : 0,
      forms: new Map(),
    });
  }

  for (const p of navProducts || []) {
    const catName = p.category || 'General Medicines';
    if (!byCategory.has(catName)) {
      byCategory.set(catName, { name: catName, count: 0, forms: new Map() });
    }
    const catNode = byCategory.get(catName);
    catNode.count += 1;

    const formName = p.form || 'Standard';
    if (!catNode.forms.has(formName)) {
      catNode.forms.set(formName, { name: formName, groups: new Map() });
    }
    const formNode = catNode.forms.get(formName);

    const groupName = p.manufacturer || p.genericName || 'Mediescare Stock';
    if (!formNode.groups.has(groupName)) {
      formNode.groups.set(groupName, { name: groupName, products: [] });
    }
    formNode.groups.get(groupName).products.push(p);
  }

  return Array.from(byCategory.values()).map((cat) => ({
    name: cat.name,
    count: cat.count,
    forms: Array.from(cat.forms.values()).map((f) => ({
      name: f.name,
      groups: Array.from(f.groups.values()).map((g) => ({
        name: g.name,
        products: g.products.slice(0, 12),
      })),
    })),
  }));
}

export default function Header({ pharmacy, categories = [], navProducts = [] }) {
  const router = useRouter();
  const pathname = usePathname();
  const { itemCount, lastAddedAt, setDrawerOpen } = useCart();
  const { user, logout } = useAuth();
  const [badgeBump, setBadgeBump] = useState(false);

  // Desktop Search State (5s pause-to-match)
  const [query, setQuery] = useState('');
  const [searchStatus, setSearchStatus] = useState('idle');
  const [searchGroups, setSearchGroups] = useState(null);
  const [showDropdown, setShowDropdown] = useState(false);

  // Mobile States (5s pause-to-match)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMenuMounted, setMobileMenuMounted] = useState(false);
  const [mobileMenuVisible, setMobileMenuVisible] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileQuery, setMobileQuery] = useState('');
  const [mobileSearchStatus, setMobileSearchStatus] = useState('idle');
  const [mobileGroups, setMobileGroups] = useState(null);
  const [expandedCat, setExpandedCat] = useState(null);
  const [expandedForm, setExpandedForm] = useState(null);
  const catalogCacheRef = useRef(null);
  const desktopSearchTimerRef = useRef(null);
  const mobileSearchTimerRef = useRef(null);

  // User Popover & Multi-Level Desktop Category Hover State & Scrolled Header
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [activeCat, setActiveCat] = useState(null);
  const [activeFormIdx, setActiveFormIdx] = useState(null);
  const [activeGroupIdx, setActiveGroupIdx] = useState(null);
  const [flyoutReverse, setFlyoutReverse] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    function onScroll() {
      setIsScrolled(window.scrollY > 110);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!lastAddedAt) return undefined;
    setBadgeBump(true);
    const id = setTimeout(() => setBadgeBump(false), 600);
    return () => clearTimeout(id);
  }, [lastAddedAt]);

  const searchRef = useRef(null);
  const mobileSearchInputRef = useRef(null);
  const userMenuRef = useRef(null);
  const hoverCloseTimer = useRef(null);

  useBodyScrollLock(mobileMenuOpen || mobileSearchOpen);

  useEffect(() => {
    if (mobileMenuOpen) {
      setMobileMenuMounted(true);
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => setMobileMenuVisible(true));
      });
      return () => cancelAnimationFrame(id);
    }
    setMobileMenuVisible(false);
    const timer = setTimeout(() => setMobileMenuMounted(false), 320);
    return () => clearTimeout(timer);
  }, [mobileMenuOpen]);

  const hierarchy = useMemo(() => buildCategoryHierarchy(categories, navProducts), [categories, navProducts]);

  // Outside clicks
  useEffect(() => {
    function handleOutside(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) setShowDropdown(false);
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setUserMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Autofocus mobile search input
  useEffect(() => {
    if (mobileSearchOpen) {
      const id = setTimeout(() => mobileSearchInputRef.current?.focus(), 80);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [mobileSearchOpen]);

  async function executeCategorizedSearch(rawQ, maxProducts, setStatus, setGroups, signal) {
    const clean = rawQ.trim();
    if (clean.length < 2) {
      setStatus('idle');
      setGroups(null);
      return;
    }
    setStatus('loading');
    try {
      let data = catalogCacheRef.current;
      if (!data) {
        const res = await fetch('/api/catalog', { signal, cache: 'no-store' });
        if (!res.ok) return;
        data = await res.json();
        catalogCacheRef.current = data;
      }
      setGroups(buildCategorizedMatches(data, clean, maxProducts));
      setStatus('done');
    } catch (_) {}
  }

  // Preload no-results illustration so it displays smoothly without text flash
  useEffect(() => {
    const img = new window.Image();
    img.src = '/icons/no-results.png';
  }, []);

  // Desktop autocomplete query (waits 2s after user stops typing)
  useEffect(() => {
    const q = query.trim();
    if (desktopSearchTimerRef.current) clearTimeout(desktopSearchTimerRef.current);
    if (q.length < 2) {
      setSearchStatus('idle');
      setSearchGroups(null);
      return undefined;
    }
    const controller = new AbortController();
    setSearchStatus('waiting');
    setSearchGroups(null);
    desktopSearchTimerRef.current = setTimeout(() => {
      executeCategorizedSearch(q, 6, setSearchStatus, setSearchGroups, controller.signal);
    }, 2000);
    return () => {
      if (desktopSearchTimerRef.current) clearTimeout(desktopSearchTimerRef.current);
      controller.abort();
    };
  }, [query]);

  // Mobile autocomplete query (waits 2s after user stops typing)
  useEffect(() => {
    const q = mobileQuery.trim();
    if (mobileSearchTimerRef.current) clearTimeout(mobileSearchTimerRef.current);
    if (q.length < 2) {
      setMobileSearchStatus('idle');
      setMobileGroups(null);
      return undefined;
    }
    const controller = new AbortController();
    setMobileSearchStatus('waiting');
    setMobileGroups(null);
    mobileSearchTimerRef.current = setTimeout(() => {
      executeCategorizedSearch(q, 8, setMobileSearchStatus, setMobileGroups, controller.signal);
    }, 2000);
    return () => {
      if (mobileSearchTimerRef.current) clearTimeout(mobileSearchTimerRef.current);
      controller.abort();
    };
  }, [mobileQuery]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setShowDropdown(false);
    router.push(`/catalog?q=${encodeURIComponent(q)}`);
  }

  function handleMobileSearchSubmit(e) {
    e.preventDefault();
    const q = mobileQuery.trim();
    if (!q) return;
    setMobileSearchOpen(false);
    router.push(`/catalog?q=${encodeURIComponent(q)}`);
  }

  function openCatMenu(catName, triggerEl = null) {
    if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current);
    if (triggerEl && typeof window !== 'undefined') {
      const rect = triggerEl.getBoundingClientRect();
      const flyoutMaxWidth = 710;
      const spaceRight = window.innerWidth - rect.left - 16;
      const spaceLeft = rect.right - 16;
      setFlyoutReverse(spaceRight < flyoutMaxWidth && spaceLeft > spaceRight);
    }
    if (activeCat !== catName) {
      setActiveCat(catName);
      setActiveFormIdx(null);
      setActiveGroupIdx(null);
    }
  }

  function scheduleCloseCatMenu() {
    if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current);
    hoverCloseTimer.current = setTimeout(() => {
      setActiveCat(null);
      setActiveFormIdx(null);
      setActiveGroupIdx(null);
    }, 160);
  }

  const activeCatNode = hierarchy.find((c) => c.name === activeCat) || null;
  const activeFormNode = activeFormIdx !== null ? (activeCatNode?.forms?.[activeFormIdx] || null) : null;
  const activeGroupNode = activeGroupIdx !== null ? (activeFormNode?.groups?.[activeGroupIdx] || null) : null;

  const topNoticeText =
    Number(pharmacy?.freeDeliveryAbove) > 0
      ? `Express Local Pharmacy Delivery • Free Delivery on Orders Above ${formatRs(pharmacy.freeDeliveryAbove)}`
      : 'Genuine Medicines Delivered Fast • Verified Mediescare Pharmacy Stock';

  return (
    <>
      <header className="relative z-40 w-full bg-white shadow-sm">
        {/* Top Sky-Blue Announcement Strip (scrolls naturally, not sticky) */}
        <div className="bg-[#3da6dd] text-white px-4 py-2 text-center text-xs sm:text-[13px] font-semibold">
          {topNoticeText}
        </div>

        {/* Spacer prevents layout jump when main header detaches on scroll */}
        {isScrolled && <div className="h-[72px] sm:h-[78px]" aria-hidden="true" />}

        {/* Main White Navigation Bar (slides smoothly into fixed sticky position on scroll) */}
        <div
          className={`border-b border-slate-200/80 bg-white ${
            isScrolled
              ? 'fixed top-0 left-0 right-0 z-40 shadow-md mc-header-scrolled'
              : 'relative'
          }`}
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            {/* Left: Mobile Menu Button + Logo */}
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="inline-flex lg:hidden items-center justify-center rounded-md p-2 text-slate-700 hover:bg-slate-100 transition-colors"
                aria-label="Open navigation menu"
              >
                <MenuIcon className="w-6 h-6" />
              </button>

              <Link href="/" className="flex items-center shrink-0 focus:outline-none">
                <img
                  src="/assets/mediescare-logo.svg"
                  alt="Mediescare Online Pharmacy"
                  className="h-12 sm:h-14 w-auto object-contain"
                />
              </Link>
            </div>

            {/* Center: Pill-Rounded Green-Tinted Desktop Search Bar (Image 2 style) */}
            <div ref={searchRef} className="relative hidden lg:block flex-1 max-w-xl mx-4">
              <form
                onSubmit={handleSearchSubmit}
                className="flex items-center rounded-full border-[1.5px] border-[#f1f9e6] bg-[#f1f9e6] pl-5 pr-1.5 py-1 transition-colors duration-300 focus-within:border-[#3da6dd]"
              >
                <input
                  type="search"
                  value={query}
                  onFocus={() => setShowDropdown(true)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setShowDropdown(true);
                  }}
                  placeholder="Try searching medicine name, salt/formula, or brand..."
                  className="search-tint-input w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
                  aria-label="Search medicines"
                />
                <button
                  type="submit"
                  aria-label="Search"
                  className="ml-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#8fc33e] text-white hover:bg-[#7eb031] transition-colors shadow-xs"
                >
                  <SearchIcon className="w-4 h-4" />
                </button>
              </form>

              {showDropdown && query.trim().length >= 2 && (
                <div className="mc-dropdown-slide absolute left-0 right-0 z-50 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <SearchResultsPanel
                    status={searchStatus}
                    query={query}
                    groups={searchGroups}
                    onNavigate={() => setShowDropdown(false)}
                    onSubmitAll={handleSearchSubmit}
                  />
                </div>
              )}
            </div>

            {/* Right: Track Order, Upload Rx, Mobile Search Icon, User Icon, Cart Icon */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Mobile Search Trigger Button (icon-only, matching User & Cart) */}
              <button
                type="button"
                onClick={() => setMobileSearchOpen(true)}
                aria-label="Open medicine search"
                className="inline-flex lg:hidden items-center justify-center rounded-full p-1.5 text-[#8fc33e] hover:bg-[#f1f9e6] transition-colors"
              >
                <SearchIcon className="w-6 h-6" />
              </button>

              {/* Desktop Icon Action Triggers (hidden when signed in, moved into profile dropdown) */}
              {!user && (
                <>
                  <Link
                    href="/track"
                    aria-label="Track Order"
                    title="Track Order"
                    className="hidden lg:inline-flex items-center justify-center rounded-full p-1.5 text-[#8fc33e] hover:bg-[#f1f9e6] transition-colors"
                  >
                    <TrackOrderSolidIcon className="w-7 h-7" />
                  </Link>

                  <Link
                    href="/prescription"
                    aria-label="Upload Prescription"
                    title="Upload Prescription"
                    className="hidden lg:inline-flex items-center justify-center rounded-full p-1.5 text-[#8fc33e] hover:bg-[#f1f9e6] transition-colors"
                  >
                    <RxSolidIcon className="w-7 h-7" />
                  </Link>
                </>
              )}

              {/* User Account / Auth Icon */}
              <div ref={userMenuRef} className="relative flex items-center">
                {user ? (
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((prev) => !prev)}
                    aria-label="Account menu"
                    aria-expanded={userMenuOpen}
                    className="flex h-8 items-center gap-1.5 rounded-full bg-[#e8f5fc] hover:bg-[#dceffa] p-0 pr-2 transition-colors"
                  >
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.fullName || 'Profile'}
                        className="h-8 w-8 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3da6dd] text-xs font-bold text-white">
                        {(user.fullName || user.email || 'U').slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <ChevronDownIcon
                      className={`w-4 h-4 text-[#2b89ba] transition-transform duration-150 ${userMenuOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((prev) => !prev)}
                    aria-label="Login or Sign up"
                    aria-expanded={userMenuOpen}
                    className="flex items-center justify-center rounded-full p-1.5 text-[#8fc33e] hover:bg-[#f1f9e6] transition-colors"
                  >
                    <UserSolidIcon className="w-7 h-7" />
                  </button>
                )}

                {userMenuOpen && (
                  <div className="mc-curtain-dropdown absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                    {user ? (
                      <>
                        <div
                          className="mc-nav-stagger-item border-b border-slate-100 px-3 py-2.5"
                          style={{ animationDelay: '40ms' }}
                        >
                          <p className="text-xs font-bold text-slate-900 truncate">{user.fullName}</p>
                          <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                        </div>
                        <div className="py-1.5 space-y-0.5">
                          {[
                            { href: '/account', label: 'View Profile', Icon: UserIcon },
                            { href: '/care/reminders', label: 'Medicine Reminders', Icon: MedicineReminderIcon },
                            { href: '/care/refills', label: 'Refill Orders', Icon: QuickRefillIcon },
                            { href: '/care/subscriptions', label: 'Subscription Orders', Icon: SubscriptionOrdersIcon },
                            { href: '/track', label: 'Track Order', Icon: TrackOrderSolidIcon },
                            { href: '/prescription', label: 'Upload Prescription', Icon: RxSolidIcon },
                            { href: '/contact', label: 'Contact Us', Icon: CustomerCareIcon },
                          ].map(({ href, label, Icon }, idx) => (
                            <Link
                              key={href}
                              href={href}
                              onClick={() => setUserMenuOpen(false)}
                              style={{ animationDelay: `${85 + idx * 42}ms` }}
                              className="mc-nav-stagger-item flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                            >
                              <Icon className="w-4 h-4 text-[#3da6dd] shrink-0" />
                              <span className="truncate">{label}</span>
                            </Link>
                          ))}
                        </div>
                        <div
                          className="mc-nav-stagger-item border-t border-slate-100 pt-1.5"
                          style={{ animationDelay: '390ms' }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setUserMenuOpen(false);
                              setConfirmLogoutOpen(true);
                            }}
                            className="flex w-full items-center justify-center gap-2 rounded-lg bg-rose-600 px-3 py-2 text-sm font-bold text-white hover:bg-rose-700 transition-colors"
                          >
                            <LogoutIcon className="w-4 h-4 text-white" />
                            <span>Log Out</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="p-1 space-y-1">
                        <p
                          className="mc-nav-stagger-item px-2.5 pt-1 pb-2 text-xs text-slate-500"
                          style={{ animationDelay: '40ms' }}
                        >
                          Sign in to save your delivery details and upload doctor prescriptions.
                        </p>
                        <Link
                          href="/login"
                          onClick={() => setUserMenuOpen(false)}
                          style={{ animationDelay: '90ms' }}
                          className="mc-nav-stagger-item block w-full rounded-xl bg-[#3da6dd] px-3 py-2 text-center text-sm font-bold text-white hover:bg-[#2c93c9] transition-colors"
                        >
                          Log In
                        </Link>
                        <Link
                          href="/signup"
                          onClick={() => setUserMenuOpen(false)}
                          style={{ animationDelay: '135ms' }}
                          className="mc-nav-stagger-item block w-full rounded-xl border border-slate-200 px-3 py-2 text-center text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                        >
                          Create Account
                        </Link>
                        <div
                          className="mc-nav-stagger-item border-t border-slate-100 mt-2 pt-1.5 space-y-0.5"
                          style={{ animationDelay: '180ms' }}
                        >
                          <Link
                            href="/care/reminders"
                            onClick={() => setUserMenuOpen(false)}
                            className="block rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                          >
                            Medicine Reminders &amp; Refills
                          </Link>
                          <Link
                            href="/contact"
                            onClick={() => setUserMenuOpen(false)}
                            className="block rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                          >
                            Contact Us
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Cart Icon with Conditional Compact Badge Counter */}
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open pharmacy cart"
                className="relative flex items-center justify-center rounded-full p-1.5 text-[#8fc33e] hover:bg-[#f1f9e6] transition-colors"
              >
                <CartSolidIcon className="w-7 h-7" />
                {itemCount > 0 && (
                  <span
                    className={`absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-slate-900 px-1 text-[10px] font-bold text-white shadow-xs ${
                      badgeBump ? 'mc-cart-badge-bump' : ''
                    }`}
                  >
                    {itemCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Multi-Level Nested Category Navigation Bar (Desktop, Image 3 style) */}
        <div
          className="hidden lg:block border-b border-slate-200 bg-white relative"
          onMouseLeave={scheduleCloseCatMenu}
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-1 gap-y-0.5 px-6">
            <Link
              href="/catalog"
              className="py-3.5 px-3.5 text-[14px] font-bold text-slate-700 hover:text-[#3da6dd] transition-colors shrink-0"
            >
              All Medicines
            </Link>

            {hierarchy.map((cat) => {
              const isHovered = activeCat === cat.name;
              return (
                <div
                  key={cat.name}
                  onMouseEnter={(e) => openCatMenu(cat.name, e.currentTarget)}
                  className="relative shrink-0"
                >
                  <Link
                    href={`/catalog?category=${encodeURIComponent(cat.name)}`}
                    onClick={() => setActiveCat(null)}
                    className={`inline-flex items-center gap-1.5 py-3.5 px-3.5 text-[14px] font-semibold transition-colors ${
                      isHovered ? 'text-[#8fc33e]' : 'text-slate-700 hover:text-[#3da6dd]'
                    }`}
                  >
                    <span>{cat.name}</span>
                    <ChevronDownIcon className={`w-4 h-4 transition-transform duration-150 ${isHovered ? 'rotate-180 text-[#8fc33e]' : 'text-slate-400'}`} />
                  </Link>

                  {/* Multi-level Cascading Flyout Dropdown (auto-reverses leftward near viewport right edge) */}
                  {isHovered && activeCatNode && (
                    <div
                      onMouseEnter={() => openCatMenu(cat.name)}
                      className={`mc-dropdown-slide absolute top-full z-50 pt-1 ${
                        flyoutReverse ? 'right-0' : 'left-0'
                      }`}
                    >
                      <div
                        className={`mc-neu-card flex max-w-[calc(100vw-2rem)] rounded-xl overflow-hidden min-h-[320px] ${
                          flyoutReverse ? 'flex-row-reverse' : 'flex-row'
                        }`}
                      >
                        {/* Level 2: Dosage Forms */}
                        <div
                          className={`w-56 py-1.5 ${
                            flyoutReverse ? 'border-l border-slate-200/70' : 'border-r border-slate-200/70'
                          }`}
                        >
                          <div className="px-3.5 py-1.5 text-[11px] font-bold uppercase text-slate-400">
                            Dosage Forms
                          </div>
                          {activeCatNode.forms.length === 0 ? (
                            <p className="px-3.5 py-3 text-xs text-slate-500">No products available yet</p>
                          ) : (
                            activeCatNode.forms.map((formItem, fIdx) => {
                              const selected = activeFormIdx === fIdx;
                              const arrow = flyoutReverse ? (
                                <ChevronLeftIcon className={`w-4 h-4 shrink-0 ${selected ? 'text-white' : 'text-slate-400'}`} />
                              ) : (
                                <ChevronRightIcon className={`w-4 h-4 shrink-0 ${selected ? 'text-white' : 'text-slate-400'}`} />
                              );
                              return (
                                <Link
                                  key={formItem.name}
                                  href={`/catalog?category=${encodeURIComponent(activeCatNode.name)}&form=${encodeURIComponent(formItem.name)}`}
                                  onMouseEnter={() => {
                                    setActiveFormIdx(fIdx);
                                    setActiveGroupIdx(null);
                                  }}
                                  onClick={() => setActiveCat(null)}
                                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-[13px] font-semibold transition-colors ${
                                    selected
                                      ? 'bg-[#8fc33e] text-white'
                                      : 'text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  {flyoutReverse ? (
                                    <>
                                      {arrow}
                                      <span className="truncate text-right">{formItem.name}</span>
                                    </>
                                  ) : (
                                    <>
                                      <span className="truncate">{formItem.name}</span>
                                      {arrow}
                                    </>
                                  )}
                                </Link>
                              );
                            })
                          )}
                        </div>

                        {/* Level 3: Manufacturers / Generic Brands */}
                        {activeFormNode && (
                          <div
                            className={`w-56 py-1.5 ${
                              flyoutReverse ? 'border-l border-slate-200/70' : 'border-r border-slate-200/70'
                            }`}
                          >
                            <div className="px-3.5 py-1.5 text-[11px] font-bold uppercase text-slate-400">
                              Brand / Manufacturer
                            </div>
                            {activeFormNode.groups.map((grp, gIdx) => {
                              const selected = activeGroupIdx === gIdx;
                              const arrow = flyoutReverse ? (
                                <ChevronLeftIcon className={`w-4 h-4 shrink-0 ${selected ? 'text-white' : 'text-slate-400'}`} />
                              ) : (
                                <ChevronRightIcon className={`w-4 h-4 shrink-0 ${selected ? 'text-white' : 'text-slate-400'}`} />
                              );
                              return (
                                <Link
                                  key={grp.name}
                                  href={`/catalog?category=${encodeURIComponent(activeCatNode.name)}&form=${encodeURIComponent(activeFormNode.name)}&q=${encodeURIComponent(grp.name)}`}
                                  onMouseEnter={() => setActiveGroupIdx(gIdx)}
                                  onClick={() => setActiveCat(null)}
                                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-[13px] font-semibold transition-colors ${
                                    selected
                                      ? 'bg-[#8fc33e] text-white'
                                      : 'text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  {flyoutReverse ? (
                                    <>
                                      {arrow}
                                      <span className="truncate text-right">{grp.name}</span>
                                    </>
                                  ) : (
                                    <>
                                      <span className="truncate">{grp.name}</span>
                                      {arrow}
                                    </>
                                  )}
                                </Link>
                              );
                            })}
                          </div>
                        )}

                        {/* Level 4: Leaf Medicines / Products */}
                        {activeGroupNode && (
                          <div className="w-64 py-1.5 bg-white/40">
                            <div className="px-3.5 py-1.5 text-[11px] font-bold uppercase text-slate-400">
                              Products
                            </div>
                            <div className="max-h-72 overflow-y-auto">
                              {activeGroupNode.products.map((prod) => (
                                <Link
                                  key={prod.id}
                                  href={`/products/${encodeURIComponent(getProductSlug(prod))}`}
                                  onClick={() => setActiveCat(null)}
                                  className="flex items-center justify-between gap-2 px-3.5 py-2 text-[13px] text-slate-700 hover:bg-brand-50 hover:text-[#3da6dd] transition-colors"
                                >
                                  <span className="truncate font-medium">{prod.label}</span>
                                  <span className={`text-[11px] font-bold shrink-0 ${prod.inStock ? 'text-[#8fc33e]' : 'text-rose-500'}`}>
                                    {formatRs(prod.mrp)}
                                  </span>
                                </Link>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </header>

      {/* Mobile Search Modal */}
      {mobileSearchOpen && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-white mc-modal-pop">
          <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
            <form onSubmit={handleMobileSearchSubmit} className="flex flex-1 items-center rounded-full border border-slate-400 bg-[#f1f9e6] pl-4 pr-1.5 py-1.5">
              <input
                ref={mobileSearchInputRef}
                type="search"
                value={mobileQuery}
                onChange={(e) => setMobileQuery(e.target.value)}
                placeholder="Search medicine, generic salt, or brand..."
                className="search-tint-input w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Submit mobile search"
                className="ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8fc33e] text-white"
              >
                <SearchIcon className="w-4 h-4" />
              </button>
            </form>
            <button
              type="button"
              onClick={() => setMobileSearchOpen(false)}
              aria-label="Close search modal"
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
            >
              <CloseIcon className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 sm:p-4">
            <SearchResultsPanel
              mobile
              status={mobileSearchStatus}
              query={mobileQuery}
              groups={mobileGroups}
              onNavigate={() => setMobileSearchOpen(false)}
              onSubmitAll={handleMobileSearchSubmit}
            />
          </div>
        </div>
      )}

      {/* Mobile Top-Down Staggered Navigation Menu Overlay */}
      {mobileMenuMounted && (
        <div
          className={`fixed inset-0 z-[70] bg-white flex flex-col overflow-y-auto overflow-x-hidden transition-transform duration-300 ease-out ${
            mobileMenuVisible ? 'translate-y-0' : '-translate-y-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 shrink-0">
            <img src="/assets/mediescare-logo.svg" alt="Mediescare" className="h-9 w-auto" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100"
            >
              <CloseIcon className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 max-w-full">
            <div className="divide-y divide-slate-200">
              {[
                { href: '/', label: 'Home' },
                { href: '/catalog', label: 'All Medicines' },
                { href: '/care/reminders', label: 'Medicine Reminders' },
                { href: '/care/refills', label: 'Refill Orders' },
                { href: '/care/subscriptions', label: 'Subscription Orders' },
                { href: '/track', label: 'Track Order' },
                { href: '/prescription', label: 'Upload Prescription' },
                { href: '/contact', label: 'Contact Us' },
              ].map((item, idx) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  style={{ animationDelay: `${idx * 55}ms` }}
                  className="mc-nav-stagger-item flex items-center justify-between py-3.5 text-base font-bold text-slate-800 hover:text-[#3da6dd] transition-colors"
                >
                  <span className="truncate">{item.label}</span>
                  <ChevronRightIcon className="w-4 h-4 shrink-0 text-slate-400" />
                </Link>
              ))}
            </div>

            <div style={{ animationDelay: '240ms' }} className="mc-nav-stagger-item">
              <Link
                href={user ? '/account' : '/login'}
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full rounded-md bg-[#3da6dd] py-3 text-center text-sm font-bold text-white hover:bg-[#2c93c9] transition-colors"
              >
                {user ? `My Account (${user.fullName})` : 'Log In / Sign Up'}
              </Link>
            </div>

            {/* Nested Multi-Level Category Accordion on Mobile */}
            {hierarchy.length > 0 && (
              <div style={{ animationDelay: '300ms' }} className="mc-nav-stagger-item pt-3">
                <p className="px-1 pb-2 text-xs font-bold uppercase text-slate-400">
                  Browse Categories
                </p>
                <div className="space-y-2">
                  {hierarchy.map((cat) => {
                    const isOpen = expandedCat === cat.name;
                    return (
                      <div key={cat.name} className="rounded-xl border border-slate-200 overflow-hidden">
                        <div className="flex items-center justify-between bg-white px-4 py-3">
                          <Link
                            href={`/catalog?category=${encodeURIComponent(cat.name)}`}
                            onClick={() => setMobileMenuOpen(false)}
                            className="font-bold text-sm text-slate-800 truncate"
                          >
                            {cat.name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setExpandedCat(isOpen ? null : cat.name);
                              setExpandedForm(null);
                            }}
                            className="p-1 text-slate-500"
                            aria-label={`Toggle ${cat.name} subcategories`}
                          >
                            <ChevronDownIcon className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180 text-[#8fc33e]' : ''}`} />
                          </button>
                        </div>

                        {isOpen && (
                          <div className="bg-slate-50 px-3 py-2 space-y-1.5 border-t border-slate-100">
                            {cat.forms.map((formItem) => {
                              const formOpen = expandedForm === `${cat.name}:${formItem.name}`;
                              return (
                                <div key={formItem.name} className="rounded-lg bg-white border border-slate-100">
                                  <div className="flex items-center justify-between px-3 py-2">
                                    <Link
                                      href={`/catalog?category=${encodeURIComponent(cat.name)}&form=${encodeURIComponent(formItem.name)}`}
                                      onClick={() => setMobileMenuOpen(false)}
                                      className="text-xs font-bold text-slate-700"
                                    >
                                      {formItem.name}
                                    </Link>
                                    <button
                                      type="button"
                                      onClick={() => setExpandedForm(formOpen ? null : `${cat.name}:${formItem.name}`)}
                                      className="p-1 text-slate-400"
                                      aria-label={`Toggle ${formItem.name}`}
                                    >
                                      <ChevronDownIcon className={`w-3.5 h-3.5 transition-transform ${formOpen ? 'rotate-180 text-[#3da6dd]' : ''}`} />
                                    </button>
                                  </div>
                                  {formOpen && (
                                    <div className="border-t border-slate-100 px-3 py-2 space-y-1">
                                      {formItem.groups.flatMap((g) => g.products).map((prod) => (
                                        <Link
                                          key={prod.id}
                                          href={`/products/${encodeURIComponent(getProductSlug(prod))}`}
                                          onClick={() => setMobileMenuOpen(false)}
                                          className="flex items-center justify-between py-1 text-xs text-slate-600 hover:text-[#3da6dd]"
                                        >
                                          <span className="truncate">{prod.label}</span>
                                          <span className="font-semibold text-[#8fc33e] shrink-0 ml-2">{formatRs(prod.mrp)}</span>
                                        </Link>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div style={{ animationDelay: '340ms' }} className="mc-nav-stagger-item pt-3 border-t border-slate-100">
              <p className="px-1 pb-2 text-xs font-bold uppercase text-slate-400">
                Help &amp; Policies
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/policies"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-[#3da6dd]"
                >
                  Shipping &amp; Returns
                </Link>
                <Link
                  href="/terms"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-[#3da6dd]"
                >
                  Terms &amp; Conditions
                </Link>
                <Link
                  href="/privacy-policy"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-[#3da6dd]"
                >
                  Privacy Policy
                </Link>
              </div>
            </div>

            {user && (
              <div style={{ animationDelay: '360ms' }} className="mc-nav-stagger-item pt-3">
                <button
                  type="button"
                  onClick={() => setConfirmLogoutOpen(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-3 text-sm font-bold text-white transition-colors"
                >
                  <LogoutIcon className="w-4 h-4 text-white" />
                  <span>Log Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmLogoutOpen}
        onClose={() => setConfirmLogoutOpen(false)}
        busy={loggingOut}
        onConfirm={async () => {
          setLoggingOut(true);
          try {
            await logout();
            setConfirmLogoutOpen(false);
            setUserMenuOpen(false);
            setMobileMenuOpen(false);
            const isProtected = MEMBER_ONLY_ROUTES.some(
              (prefix) => pathname === prefix || pathname?.startsWith(`${prefix}/`)
            );
            if (isProtected) {
              router.replace('/');
            }
            router.refresh();
          } finally {
            setLoggingOut(false);
          }
        }}
        title="Log Out of MediesCare?"
        description="Are you sure you want to log out of your account? Your saved prescriptions and reminders will remain safe for your next sign-in."
        cancelLabel="Stay Signed In"
        confirmLabel="Yes, Log Out"
        variant="warning"
        icon={<LogoutIcon className="w-4 h-4" />}
      />
    </>
  );
}
