export function BrandLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Primary themed badge */}
      <rect width="64" height="64" rx="14" fill="var(--primary)" />
      {/* Subtle inner book/cashbook cover */}
      <rect x="15" y="14" width="32" height="36" rx="5" fill="#FFFFFF" />
      {/* Book spine accent */}
      <rect x="15" y="14" width="7" height="36" rx="3.5" fill="#FFEDD5" />
      {/* Ledger lines */}
      <rect x="27" y="23" width="14" height="3.5" rx="1.75" fill="var(--primary)" />
      <rect x="27" y="30.5" width="10" height="3.5" rx="1.75" fill="var(--primary)" opacity="0.55" />
      <rect x="27" y="38" width="13" height="3.5" rx="1.75" fill="var(--primary)" opacity="0.35" />
      {/* Warm gold/cream coin badge */}
      <circle cx="46" cy="18" r="8.5" fill="#FDE68A" stroke="var(--primary)" strokeWidth="2.5" />
      <path
        d="M46 14.2V21.8M42.2 18H49.8"
        stroke="#B45309"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
