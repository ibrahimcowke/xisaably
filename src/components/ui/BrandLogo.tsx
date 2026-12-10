import { useId } from 'react';

export function BrandLogo({ className = 'w-7 h-7' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `hisaably-bg-${uid}`;
  const coinId = `hisaably-coin-${uid}`;
  const sheenId = `hisaably-sheen-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={bgId} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--primary)" />
          <stop offset="100%" stopColor="var(--primary-hover)" />
        </linearGradient>
        <linearGradient id={sheenId} x1="32" y1="0" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={coinId} x1="40" y1="10" x2="54" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>

      {/* Main iconic squircle */}
      <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />
      <rect width="64" height="64" rx="16" fill={`url(#${sheenId})`} />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        stroke="#FFFFFF"
        strokeOpacity="0.22"
        strokeWidth="1.5"
      />

      {/* Crisp Cashbook Card */}
      <rect x="14" y="14" width="33" height="37" rx="7" fill="#FFFFFF" />
      {/* Warm book spine */}
      <path
        d="M14 21C14 17.134 17.134 14 21 14H22.5V51H21C17.134 51 14 47.866 14 44V21Z"
        fill="#FFEDD5"
      />

      {/* Stylized "H" + rising growth crossbar */}
      <rect x="26" y="23" width="4.2" height="19" rx="2.1" fill="var(--primary)" />
      <rect x="37.8" y="21" width="4.2" height="21" rx="2.1" fill="var(--primary)" />
      <path
        d="M28 34.5L39.8 29.5"
        stroke="var(--primary)"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Signature Gold Coin + Plus Badge */}
      <circle cx="47" cy="17.5" r="9.5" fill={`url(#${coinId})`} stroke="var(--primary)" strokeWidth="2.5" />
      <path
        d="M47 13.5V21.5M43 17.5H51"
        stroke="#92400E"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
