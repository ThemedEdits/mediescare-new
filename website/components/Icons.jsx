export function SvgIcon({ children, className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={`icon-stroke shrink-0 ${className}`} aria-hidden="true">
      {children}
    </svg>
  );
}

export function SearchIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </SvgIcon>
  );
}

export function CartIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <circle cx="9" cy="20" r="1.5" />
      <circle cx="18" cy="20" r="1.5" />
      <path d="M2.5 3.5h3l2.2 11.2a1.5 1.5 0 0 0 1.5 1.2h9.2a1.5 1.5 0 0 0 1.4-1.1L21.5 7H6.2" />
    </SvgIcon>
  );
}

export function UploadRxIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M12 18v-6M9 15h6" />
    </SvgIcon>
  );
}

export function MenuIcon({ className = 'w-6 h-6' }) {
  return (
    <SvgIcon className={className}>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </SvgIcon>
  );
}

export function CloseIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <path d="M18 6 6 18M6 6l12 12" />
    </SvgIcon>
  );
}

export function ChevronDownIcon({ className = 'w-4 h-4' }) {
  return (
    <SvgIcon className={className}>
      <path d="m6 9 6 6 6-6" />
    </SvgIcon>
  );
}

export function ChevronRightIcon({ className = 'w-4 h-4' }) {
  return (
    <SvgIcon className={className}>
      <path d="m9 6 6 6-6 6" />
    </SvgIcon>
  );
}

export function ShieldCheckIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z" />
      <path d="m9 12 2 2 4-4" />
    </SvgIcon>
  );
}

export function SnowflakeIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1" />
    </SvgIcon>
  );
}

export function TruckFastIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <path d="M3 6h11v10H3zM14 9h4l3 3v4h-7" />
      <circle cx="7" cy="19" r="1.7" />
      <circle cx="17" cy="19" r="1.7" />
    </SvgIcon>
  );
}

export function PillIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7zM8.5 8.5l7 7" />
    </SvgIcon>
  );
}

export function PhoneIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.4 2.1L8.1 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.9.7A2 2 0 0 1 22 16.9z" />
    </SvgIcon>
  );
}

export function CustomerCareIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <path d="M4 13v-1a8 8 0 0 1 16 0v1" />
      <rect x="3" y="13" width="3" height="5" rx="1.2" />
      <rect x="18" y="13" width="3" height="5" rx="1.2" />
      <path d="M18 18v1a3 3 0 0 1-3 3h-3" />
    </SvgIcon>
  );
}

export function CheckCircleIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="m8.5 12.2 2.3 2.3 4.8-4.8" />
    </SvgIcon>
  );
}

export function SmileyThumbsUpIcon({ className = 'w-20 h-14' }) {
  return (
    <svg viewBox="0 0 120 74" className={`shrink-0 ${className}`} fill="none" aria-hidden="true">
      {/* Smiley Circle with right opening matching reference */}
      <path
        d="M 59 23 A 29 29 0 1 0 58 55"
        stroke="#3da6dd"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      {/* Eyes */}
      <ellipse cx="29" cy="30" rx="3.4" ry="5.5" fill="#3da6dd" />
      <ellipse cx="44" cy="30" rx="3.4" ry="5.5" fill="#3da6dd" />
      {/* Smile */}
      <path
        d="M 21 44 Q 36.5 57 52 44"
        stroke="#3da6dd"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      {/* Thumbs up cuff */}
      <path
        d="M 66 30 H 74 V 59 H 64 Z"
        fill="#8fc33e"
        stroke="#8fc33e"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Thumbs up hand */}
      <path
        d="M 79 31 L 91 12 C 93 9 98 11 97 16 L 95 27 H 109 C 113 27 115 30 114 34 L 110 53 C 109 57 106 59 102 59 H 79 Z"
        stroke="#8fc33e"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PlusIcon({ className = 'w-4 h-4' }) {
  return (
    <SvgIcon className={className}>
      <path d="M12 5v14M5 12h14" />
    </SvgIcon>
  );
}

export function MinusIcon({ className = 'w-4 h-4' }) {
  return (
    <SvgIcon className={className}>
      <path d="M5 12h14" />
    </SvgIcon>
  );
}

export function TrashIcon({ className = 'w-4 h-4' }) {
  return (
    <SvgIcon className={className}>
      <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 10v6M14 10v6" />
    </SvgIcon>
  );
}

export function MapPinIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
      <circle cx="12" cy="10" r="2.5" />
    </SvgIcon>
  );
}

export function FilterIcon({ className = 'w-4 h-4' }) {
  return (
    <SvgIcon className={className}>
      <path d="M3 5h18l-7 8v6l-4 2v-8z" />
    </SvgIcon>
  );
}

export function FileCheckIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M9 15l2 2 4-4" />
    </SvgIcon>
  );
}

export function ChevronLeftIcon({ className = 'w-4 h-4' }) {
  return (
    <SvgIcon className={className}>
      <path d="m15 6-6 6 6 6" />
    </SvgIcon>
  );
}

export function UserIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </SvgIcon>
  );
}

export function UserSolidIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 24 24" className={`fill-current shrink-0 ${className}`} aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0H4.5z" />
    </svg>
  );
}

export function CartSolidIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 24 24" className={`fill-current shrink-0 ${className}`} aria-hidden="true">
      <path d="M7.5 18a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zm9.5 0a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5zM2.5 3.5a1 1 0 0 0 0 2h1.9l2.1 9.5a2 2 0 0 0 1.95 1.55h8.6a2 2 0 0 0 1.93-1.48l1.7-6.3A1 1 0 0 0 19.72 7.5H6.9l-.5-2.28A2 2 0 0 0 4.45 3.5H2.5z" />
    </svg>
  );
}

export function TrackOrderSolidIcon({ className = 'w-7 h-7' }) {
  return (
    <svg viewBox="0 0 24 24" className={`fill-current shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <mask id="mc-track-pin-mask">
          <rect width="24" height="24" fill="#ffffff" />
          <circle cx="12" cy="6.2" r="2.1" fill="#000000" />
          <path d="M12.2 12.2 L8.3 14.8 L8.3 17.6" stroke="#000000" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </mask>
      </defs>
      <g mask="url(#mc-track-pin-mask)">
        <path d="M12 1.2a5.2 5.2 0 0 0-5.2 5.2c0 3.2 3.3 5.8 5.2 7.1 1.9-1.3 5.2-3.9 5.2-7.1A5.2 5.2 0 0 0 12 1.2z" />
        <path d="M12 10.6 19.5 14v5.8L12 23.2 4.5 19.8V14L12 10.6z" />
      </g>
    </svg>
  );
}

export function RxSolidIcon({ className = 'w-7 h-7' }) {
  return (
    <svg viewBox="0 0 24 24" className={`fill-current shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <mask id="mc-rx-doc-mask">
          <rect width="24" height="24" fill="#ffffff" />
          <path d="M15.5 2.4V7h4.6" stroke="#000000" strokeWidth="1.6" fill="#000000" />
          <rect x="8.6" y="5.5" width="2.4" height="6" rx="0.7" fill="#000000" />
          <rect x="6.8" y="7.3" width="6" height="2.4" rx="0.7" fill="#000000" />
          <circle cx="8" cy="14.5" r="1.2" fill="#000000" />
          <rect x="10.8" y="13.7" width="6.2" height="1.6" rx="0.8" fill="#000000" />
          <circle cx="8" cy="18.3" r="1.2" fill="#000000" />
          <rect x="10.8" y="17.5" width="6.2" height="1.6" rx="0.8" fill="#000000" />
        </mask>
      </defs>
      <path
        mask="url(#mc-rx-doc-mask)"
        d="M6.2 2h9.6L20 6.2v13.6A2.2 2.2 0 0 1 17.8 22H6.2A2.2 2.2 0 0 1 4 19.8V4.2A2.2 2.2 0 0 1 6.2 2z"
      />
    </svg>
  );
}

export function EmptyCartIllustrationIcon({ className = 'w-16 h-16' }) {
  return (
    <svg viewBox="0 0 64 64" className={`shrink-0 ${className}`} fill="none" aria-hidden="true">
      {/* Three radiating lines above cart */}
      <path d="M24 12 L21 6" stroke="#8fc33e" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M34 11 L34 4" stroke="#8fc33e" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M44 12 L47 6" stroke="#8fc33e" strokeWidth="3.2" strokeLinecap="round" />
      {/* Cart handle & basket */}
      <path
        d="M8 17 H15 L20.5 41 H51 L55.5 23 H17"
        stroke="#8fc33e"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Two inner basket ribs */}
      <path d="M29 28 L28 35" stroke="#8fc33e" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M41 28 L42 35" stroke="#8fc33e" strokeWidth="3.2" strokeLinecap="round" />
      {/* Hollow ring wheels */}
      <circle cx="25" cy="50" r="4.5" stroke="#8fc33e" strokeWidth="3.6" />
      <circle cx="46" cy="50" r="4.5" stroke="#8fc33e" strokeWidth="3.6" />
    </svg>
  );
}

export function ExternalBoxArrowIcon({ className = 'w-3.5 h-3.5' }) {
  return (
    <SvgIcon className={className}>
      <path d="M14 5h5v5" />
      <path d="M10 14 19 5" />
      <path d="M19 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5" />
    </SvgIcon>
  );
}

export function FacebookCircleIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 24 24" className={`fill-current shrink-0 ${className}`} aria-hidden="true">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

export function InstagramCircleIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 24 24" className={`fill-current shrink-0 ${className}`} aria-hidden="true">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
    </svg>
  );
}

export function WhatsappIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={`fill-current shrink-0 ${className}`} aria-hidden="true">
      <path d="M12.04 2C6.51 2 2 6.51 2 12.04c0 1.77.46 3.5 1.34 5.02L2 22l5.08-1.33a10.02 10.02 0 0 0 4.96 1.3h.01c5.53 0 10.03-4.5 10.03-10.03A10.04 10.04 0 0 0 12.04 2zm5.82 14.23c-.25.7-1.45 1.34-2 1.42-.51.08-1.15.11-1.85-.12-.42-.14-.97-.32-1.67-.62-2.94-1.27-4.86-4.23-5.01-4.43-.15-.2-1.2-1.6-1.2-3.05 0-1.45.76-2.16 1.03-2.46.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.25.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.3.76 1.25 1.63 2.02 1.12 1 2.07 1.31 2.37 1.46.3.15.47.12.64-.08.17-.2.74-.86.94-1.16.2-.3.39-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.34.08.12.08.7-.17 1.4z" />
    </svg>
  );
}

export function PackageCheckIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <path d="M12 2 3.5 6.5v11L12 22l8.5-4.5v-11z" />
      <path d="m3.5 6.5 8.5 4.5 8.5-4.5M12 11v11" />
    </SvgIcon>
  );
}

export function LockIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </SvgIcon>
  );
}

export function LogoutIcon({ className = 'w-4 h-4' }) {
  return (
    <SvgIcon className={className}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
    </SvgIcon>
  );
}

export function EyeIcon({ className = 'w-4 h-4' }) {
  return (
    <SvgIcon className={className}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </SvgIcon>
  );
}

export function EyeOffIcon({ className = 'w-4 h-4' }) {
  return (
    <SvgIcon className={className}>
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.5 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94M9.9 4.24A10.94 10.94 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22" />
    </SvgIcon>
  );
}

export function InfoCircleIcon({ className = 'w-5 h-5' }) {
  return (
    <SvgIcon className={className}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 16v-4M12 8h.01" />
    </SvgIcon>
  );
}

export function CategoryIcon({ name = '', className = 'w-6 h-6' }) {
  const n = String(name || '').toLowerCase();
  if (n.includes('baby') || n.includes('mother') || n.includes('diaper') || n.includes('milk')) {
    return (
      <SvgIcon className={className}>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5.5 20a6.5 6.5 0 0 1 13 0M16 4c1 0 2 1 2 2" />
      </SvgIcon>
    );
  }
  if (n.includes('vitamin') || n.includes('nutrition') || n.includes('supplement')) {
    return (
      <SvgIcon className={className}>
        <path d="M12 3v18M8 7c0-2.2 1.8-4 4-4s4 1.8 4 4-4 6-4 6-4-3.8-4-6z" />
        <rect x="6" y="13" width="12" height="8" rx="3" />
      </SvgIcon>
    );
  }
  if (n.includes('device') || n.includes('surgical') || n.includes('monitor') || n.includes('equipment')) {
    return (
      <SvgIcon className={className}>
        <path d="M4 12h3l2-5 4 10 2.5-5H20" />
        <rect x="3" y="4" width="18" height="16" rx="3" />
      </SvgIcon>
    );
  }
  if (n.includes('skin') || n.includes('personal') || n.includes('cosmetic') || n.includes('care')) {
    return (
      <SvgIcon className={className}>
        <path d="M12 3c2.5 3.5 5 6.8 5 10a5 5 0 0 1-10 0c0-3.2 2.5-6.5 5-10z" />
      </SvgIcon>
    );
  }
  return <PillIcon className={className} />;
}

function MaskedPngIcon({ src, className = 'w-6 h-6' }) {
  return (
    <span
      aria-hidden="true"
      style={{
        WebkitMaskImage: `url('${src}')`,
        maskImage: `url('${src}')`,
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        backgroundColor: 'currentColor',
      }}
      className={`inline-block shrink-0 ${className}`}
    />
  );
}

export function MedicineReminderIcon({ className = 'w-6 h-6' }) {
  return <MaskedPngIcon src="/icons/care-reminder.png" className={className} />;
}

export function QuickRefillIcon({ className = 'w-6 h-6' }) {
  return <MaskedPngIcon src="/icons/care-refill.png" className={className} />;
}

export function SubscriptionOrdersIcon({ className = 'w-6 h-6' }) {
  return <MaskedPngIcon src="/icons/care-subscription.png" className={className} />;
}

export function OrderConfirmIcon({ className = 'w-14 h-14' }) {
  return <MaskedPngIcon src="/icons/ocicon.svg" className={className} />;
}

export function NoSubstituteIcon({ className = 'w-14 h-14' }) {
  return (
    <svg viewBox="0 0 48 48" className={`shrink-0 ${className}`} fill="none" aria-hidden="true">
      {/* Upper curved swap arrow with bold left-down arrowhead */}
      <path
        d="M 15.2 18.5 A 10.4 10.4 0 0 1 30.2 15.2"
        stroke="#8fc33e"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path d="M 10.8 16.5 L 14.2 23.4 L 20.4 18.8 Z" fill="#8fc33e" />

      {/* Lower curved swap arrow with bold right-up arrowhead */}
      <path
        d="M 32.8 29.5 A 10.4 10.4 0 0 1 17.8 32.8"
        stroke="#8fc33e"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path d="M 37.2 31.5 L 33.8 24.6 L 27.6 29.2 Z" fill="#8fc33e" />

      {/* Outer themed prohibition circle */}
      <circle cx="24" cy="24" r="20" stroke="#3da6dd" strokeWidth="3.6" />
      {/* White halo behind slash for clean separation */}
      <path d="M 10.2 10.2 L 37.8 37.8" stroke="#ffffff" strokeWidth="5.4" strokeLinecap="round" />
      {/* Diagonal slash */}
      <path d="M 10.2 10.2 L 37.8 37.8" stroke="#3da6dd" strokeWidth="3.6" strokeLinecap="round" />
    </svg>
  );
}

export function CheckIcon({ className = 'w-4 h-4' }) {
  return (
    <SvgIcon className={className}>
      <path d="M 5 12.5 L 9.5 17 L 19 7.5" strokeWidth="2.6" />
    </SvgIcon>
  );
}

export function TrackPlacedIcon({ className = 'w-10 h-10' }) {
  return (
    <svg viewBox="0 0 64 64" className={`shrink-0 ${className}`} fill="none" aria-hidden="true">
      {/* Downward arrow into cart */}
      <path
        d="M 40 6 V 20 M 34.5 14.5 L 40 20 L 45.5 14.5"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Cart handle & lower frame */}
      <path
        d="M 6 17 H 14.5 L 22 44.5 H 49.5"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 22 44.5 C 19 44.5 19 50 23 50 H 50"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      {/* Solid cart basket */}
      <path
        d="M 16.5 24 H 54.5 C 57 24 58.2 26 57.5 28.5 L 53.5 42 C 53 43.5 51.5 44.5 49.8 44.5 H 22 Z"
        fill="currentColor"
      />
      {/* White circle & tick inside basket */}
      <circle cx="38" cy="34.2" r="8.8" stroke="#ffffff" strokeWidth="2.8" fill="none" />
      <path
        d="M 34.2 34.5 L 36.8 37.2 L 42 31.6"
        stroke="#ffffff"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Wheels */}
      <circle cx="25.5" cy="55.5" r="3.4" stroke="currentColor" strokeWidth="3" fill="none" />
      <circle cx="46.5" cy="55.5" r="3.4" stroke="currentColor" strokeWidth="3" fill="none" />
    </svg>
  );
}

export function TrackVerifiedIcon({ className = 'w-10 h-10' }) {
  return (
    <svg viewBox="0 0 64 64" className={`shrink-0 ${className}`} fill="none" aria-hidden="true">
      {/* Scalloped verification seal */}
      <path
        d="M 32 5 C 35 5 37 8 39.8 8.8 C 42.6 9.6 45.8 7.5 48.2 9.2 C 50.6 10.9 50 14.6 51.8 17 C 53.6 19.4 57.3 19.6 58.2 22.4 C 59.1 25.2 56.4 28 56.4 31 C 56.4 34 59.1 36.8 58.2 39.6 C 57.3 42.4 53.6 42.6 51.8 45 C 50 47.4 50.6 51.1 48.2 52.8 C 45.8 54.5 42.6 52.4 39.8 53.2 C 37 54 35 57 32 57 C 29 57 27 54 24.2 53.2 C 21.4 52.4 18.2 54.5 15.8 52.8 C 13.4 51.1 14 47.4 12.2 45 C 10.4 42.6 6.7 42.4 5.8 39.6 C 4.9 36.8 7.6 34 7.6 31 C 7.6 28 4.9 25.2 5.8 22.4 C 6.7 19.6 10.4 19.4 12.2 17 C 14 14.6 13.4 10.9 15.8 9.2 C 18.2 7.5 21.4 9.6 24.2 8.8 C 27 8 29 5 32 5 Z"
        fill="currentColor"
      />
      <path
        d="M 22.5 31.8 L 28.8 38.2 L 41.8 24.8"
        stroke="#ffffff"
        strokeWidth="4.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TrackPackedIcon({ className = 'w-10 h-10' }) {
  return (
    <svg viewBox="0 0 64 64" className={`shrink-0 ${className}`} fill="none" aria-hidden="true">
      {/* Back diamond lid & flaps */}
      <path d="M 32 10 L 50 17.5 L 32 25 L 14 17.5 Z" fill="currentColor" />
      <path d="M 13 18.5 L 31 26 L 23 35.5 L 5 26 Z" fill="currentColor" stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" />
      <path d="M 51 18.5 L 33 26 L 41 35.5 L 59 26 Z" fill="currentColor" stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" />
      {/* Vertical fold line */}
      <path d="M 32 9 V 18.5" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
      {/* Box body */}
      <path d="M 12 29.5 L 32 38 V 54 L 12 45.5 Z" fill="currentColor" />
      <path d="M 52 29.5 L 32 38 V 54 L 52 45.5 Z" fill="currentColor" />
      <path d="M 32 37.5 V 54" stroke="#ffffff" strokeWidth="2.2" />
      {/* Bottom-right check circle */}
      <circle cx="46.5" cy="46.5" r="11.5" fill="currentColor" stroke="#ffffff" strokeWidth="2.6" />
      <path
        d="M 41.5 46.8 L 45 50.2 L 51.8 43.2"
        stroke="#ffffff"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TrackDispatchedIcon({ className = 'w-10 h-10' }) {
  return (
    <svg viewBox="0 0 64 64" className={`shrink-0 ${className}`} fill="none" aria-hidden="true">
      {/* Truck cargo body */}
      <rect x="11" y="19" width="33" height="22" rx="3" fill="currentColor" />
      {/* Truck cab */}
      <path
        d="M 46 24 H 52.5 C 54.2 24 55.6 25 56.4 26.5 L 59.5 32.5 V 41 H 46 Z"
        fill="currentColor"
      />
      <path d="M 48.5 26.5 H 52.5 L 56 32.5 H 48.5 Z" fill="#ffffff" />
      {/* Lower chassis */}
      <rect x="11" y="42.5" width="48.5" height="4" rx="1.5" fill="currentColor" />
      {/* Wheels */}
      <circle cx="21" cy="48.5" r="5.5" fill="currentColor" stroke="#ffffff" strokeWidth="2.4" />
      <circle cx="21" cy="48.5" r="2" fill="#ffffff" />
      <circle cx="49" cy="48.5" r="5.5" fill="currentColor" stroke="#ffffff" strokeWidth="2.4" />
      <circle cx="49" cy="48.5" r="2" fill="#ffffff" />
      {/* Location pin on top-left */}
      <path
        d="M 13.5 7 C 8.8 7 5 10.8 5 15.5 C 5 21.8 13.5 30.5 13.5 30.5 C 13.5 30.5 22 21.8 22 15.5 C 22 10.8 18.2 7 13.5 7 Z"
        fill="currentColor"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle cx="13.5" cy="15.2" r="3" fill="#ffffff" />
    </svg>
  );
}

export function TrackDeliveredIcon({ className = 'w-10 h-10' }) {
  return (
    <svg viewBox="0 0 64 64" className={`shrink-0 ${className}`} fill="none" aria-hidden="true">
      {/* Courier cap & head */}
      <path d="M 19 12.5 A 8.5 8.5 0 0 1 36 12.5 H 41 L 36 14.5 H 19 Z" fill="currentColor" />
      <path d="M 20 16 A 7.5 7.5 0 0 0 35 16 Z" fill="currentColor" />
      {/* Courier body + extended arm */}
      <path
        d="M 16 51 L 19 30 C 20 26.5 22.8 24.5 26.5 24.5 H 33.5 C 36.2 24.5 38.5 26.2 39.8 29 L 45.2 39.5 H 57.5 L 53.5 44 H 43 L 35.5 33 V 51 Z"
        fill="currentColor"
      />
      {/* Package held on right */}
      <rect x="44" y="21.5" width="15" height="15" rx="2.4" fill="currentColor" />
      <rect x="49" y="24.5" width="5" height="2.2" rx="1" fill="#ffffff" />
      {/* Bottom-left completed check circle */}
      <circle cx="16.5" cy="46.5" r="11.5" fill="currentColor" stroke="#ffffff" strokeWidth="2.8" />
      <path
        d="M 11.5 46.8 L 15 50.2 L 21.8 43.2"
        stroke="#ffffff"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TrackCancelledIcon({ className = 'w-8 h-8' }) {
  return (
    <SvgIcon className={className}>
      <circle cx="12" cy="12" r="9.5" strokeWidth="2.2" />
      <path d="m15 9-6 6M9 9l6 6" strokeWidth="2.2" />
    </SvgIcon>
  );
}

export function RxSymbolIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" aria-hidden="true">
      {/* Bold geometric R with extended diagonal leg + crossing x stroke */}
      <path
        d="M5 14V3.5H10.5C13.2 3.5 14.8 5 14.8 7.3C14.8 9.6 13.2 11.1 10.5 11.1H5M10.2 11.1L18.5 21M18.2 11.8L11.2 21"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}
