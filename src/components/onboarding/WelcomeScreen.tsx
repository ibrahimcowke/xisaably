import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  Cloud,
  Globe,
  Lock,
  Palette,
  ShieldCheck,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { THEME_OPTIONS, useTheme } from '../../app/providers/ThemeProvider';
import type { CurrencyCode, LanguageCode, ThemeMode } from '../../types/domain';
import { BrandLogo } from '../ui/BrandLogo';

export const WELCOME_SEEN_KEY = 'hisaably_welcome_seen';

export function hasSeenWelcome(): boolean {
  try {
    return localStorage.getItem(WELCOME_SEEN_KEY) === '1';
  } catch {
    return true;
  }
}

export function markWelcomeSeen(): void {
  try {
    localStorage.setItem(WELCOME_SEEN_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export function resetWelcomeSeen(): void {
  try {
    localStorage.removeItem(WELCOME_SEEN_KEY);
  } catch {
    // ignore storage errors
  }
}

const CURRENCY_CHOICES: { code: CurrencyCode; label: string; symbol: string }[] = [
  { code: 'USD', label: 'US Dollar', symbol: '$' },
  { code: 'SOS', label: 'Somali Shilling', symbol: 'Sh' },
  { code: 'KES', label: 'Kenyan Shilling', symbol: 'KSh' },
  { code: 'EUR', label: 'Euro', symbol: '€' },
  { code: 'GBP', label: 'British Pound', symbol: '£' },
  { code: 'ETB', label: 'Ethiopian Birr', symbol: 'Br' },
  { code: 'AED', label: 'UAE Dirham', symbol: 'د.إ' },
  { code: 'SAR', label: 'Saudi Riyal', symbol: '﷼' },
];

const LANGUAGE_CHOICES: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'so', label: 'Soomaali' },
  { code: 'ar', label: 'العربية' },
];

function CashbookGraphic() {
  return (
    <div className="relative w-full max-w-[300px] sm:max-w-[330px] mx-auto h-[215px] sm:h-[235px] flex items-center justify-center select-none">
      {/* Ambient glow */}
      <div
        className="absolute w-44 h-44 rounded-full blur-3xl opacity-30 animate-pulse"
        style={{ background: 'var(--primary)' }}
      />

      {/* Main animated Cashbook card SVG */}
      <svg
        viewBox="0 0 320 220"
        fill="none"
        className="relative w-full h-full drop-shadow-md animate-scale-pop"
        aria-hidden="true"
      >
        {/* Main Ledger Card */}
        <rect
          x="36"
          y="26"
          width="248"
          height="164"
          rx="20"
          fill="var(--surface)"
          stroke="var(--border)"
          strokeWidth="2"
        />
        {/* Top accent strip */}
        <rect x="36" y="26" width="248" height="44" rx="20" fill="var(--primary)" fillOpacity="0.12" />
        <rect x="36" y="54" width="248" height="16" fill="var(--primary)" fillOpacity="0.12" />
        {/* Card header dots & balance label */}
        <circle cx="58" cy="48" r="7" fill="var(--primary)" />
        <rect x="74" y="42" width="76" height="6" rx="3" fill="var(--text)" fillOpacity="0.85" />
        <rect x="74" y="52" width="46" height="4" rx="2" fill="var(--text-muted)" fillOpacity="0.55" />
        <rect x="214" y="42" width="52" height="14" rx="7" fill="var(--primary)" fillOpacity="0.18" />
        <rect x="224" y="47" width="32" height="4" rx="2" fill="var(--primary)" />

        {/* Row 1: Cash In */}
        <rect x="52" y="84" width="216" height="36" rx="10" fill="var(--surface-elevated)" />
        <circle cx="70" cy="102" r="9" fill="#15803D" fillOpacity="0.18" />
        <path d="M70 98V106M66 102H74" stroke="#15803D" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="88" y="95" width="78" height="5.5" rx="2.75" fill="var(--text)" fillOpacity="0.8" />
        <rect x="88" y="105" width="48" height="4" rx="2" fill="var(--text-muted)" fillOpacity="0.5" />
        <rect x="208" y="97" width="48" height="10" rx="5" fill="#15803D" fillOpacity="0.16" />
        <rect x="216" y="100.5" width="32" height="3.5" rx="1.75" fill="#15803D" />

        {/* Row 2: Cash Out */}
        <rect x="52" y="130" width="216" height="36" rx="10" fill="var(--surface-elevated)" />
        <circle cx="70" cy="148" r="9" fill="#DC2626" fillOpacity="0.18" />
        <path d="M66 148H74" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="88" y="141" width="66" height="5.5" rx="2.75" fill="var(--text)" fillOpacity="0.8" />
        <rect x="88" y="151" width="56" height="4" rx="2" fill="var(--text-muted)" fillOpacity="0.5" />
        <rect x="214" y="143" width="42" height="10" rx="5" fill="#DC2626" fillOpacity="0.16" />
        <rect x="222" y="146.5" width="26" height="3.5" rx="1.75" fill="#DC2626" />
      </svg>

      {/* Floating Cash In pill */}
      <div className="animate-float-slow absolute -top-1 right-1 sm:right-2 px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] shadow-md flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-[var(--success)]" />
        <span className="text-xs font-bold font-mono-num text-[var(--success)]">+$1,250</span>
      </div>

      {/* Floating Cash Out pill */}
      <div className="animate-float-reverse absolute bottom-1 left-1 sm:left-2 px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] shadow-md flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-[var(--danger)]" />
        <span className="text-xs font-bold font-mono-num text-[var(--danger)]">-$42.50</span>
      </div>

      {/* Floating Multi-Book pill */}
      <div className="animate-float-slow absolute bottom-0 right-4 px-2.5 py-1 rounded-full bg-[var(--primary)] text-white text-[11px] font-semibold shadow-md flex items-center gap-1">
        <BookOpen className="w-3 h-3" />
        Multi-Books
      </div>
    </div>
  );
}

function AnalyticsGraphic() {
  return (
    <div className="relative w-full max-w-[300px] sm:max-w-[330px] mx-auto h-[215px] sm:h-[235px] flex items-center justify-center select-none">
      <div
        className="absolute w-44 h-44 rounded-full blur-3xl opacity-25 animate-pulse"
        style={{ background: 'var(--success)' }}
      />

      <svg
        viewBox="0 0 320 220"
        fill="none"
        className="relative w-full h-full drop-shadow-md animate-scale-pop"
        aria-hidden="true"
      >
        {/* Analytics card */}
        <rect
          x="28"
          y="28"
          width="264"
          height="162"
          rx="20"
          fill="var(--surface)"
          stroke="var(--border)"
          strokeWidth="2"
        />

        {/* Subtle grid lines */}
        <line x1="48" y1="158" x2="200" y2="158" stroke="var(--border)" strokeWidth="1.5" />
        <line x1="48" y1="126" x2="200" y2="126" stroke="var(--border)" strokeDasharray="3 3" />
        <line x1="48" y1="94" x2="200" y2="94" stroke="var(--border)" strokeDasharray="3 3" />

        {/* Animated growing bars */}
        <rect x="56" y="114" width="16" height="44" rx="5" fill="#15803D" fillOpacity="0.85" className="animate-bar-rise" />
        <rect x="76" y="130" width="16" height="28" rx="5" fill="#DC2626" fillOpacity="0.8" className="animate-bar-rise" />

        <rect x="108" y="96" width="16" height="62" rx="5" fill="#15803D" fillOpacity="0.9" className="animate-bar-rise" />
        <rect x="128" y="118" width="16" height="40" rx="5" fill="#DC2626" fillOpacity="0.8" className="animate-bar-rise" />

        <rect x="160" y="76" width="16" height="82" rx="5" fill="#15803D" className="animate-bar-rise" />
        <rect x="180" y="112" width="16" height="46" rx="5" fill="#DC2626" fillOpacity="0.85" className="animate-bar-rise" />

        {/* Mini Donut chart on right */}
        <circle cx="242" cy="112" r="28" stroke="var(--surface-elevated)" strokeWidth="10" />
        <circle
          cx="242"
          cy="112"
          r="28"
          stroke="var(--primary)"
          strokeWidth="10"
          strokeDasharray="115 62"
          strokeLinecap="round"
          transform="rotate(-90 242 112)"
        />
        <circle
          cx="242"
          cy="112"
          r="28"
          stroke="#15803D"
          strokeWidth="10"
          strokeDasharray="42 135"
          strokeDashoffset="-118"
          strokeLinecap="round"
          transform="rotate(-90 242 112)"
        />
        <text
          x="242"
          y="116"
          textAnchor="middle"
          fill="var(--text)"
          fontSize="11"
          fontWeight="700"
        >
          78%
        </text>

        {/* Card title bar */}
        <rect x="48" y="48" width="82" height="7" rx="3.5" fill="var(--text)" fillOpacity="0.85" />
        <rect x="48" y="61" width="52" height="4.5" rx="2.25" fill="var(--text-muted)" fillOpacity="0.55" />
      </svg>

      {/* Floating Savings Goal badge */}
      <div className="animate-float-slow absolute top-0 right-2 px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] shadow-md flex items-center gap-1.5">
        <Target className="w-3.5 h-3.5 text-[var(--primary)]" />
        <span className="text-xs font-bold text-[var(--text)]">Goal 78%</span>
      </div>

      {/* Floating Budget Alert badge */}
      <div className="animate-float-reverse absolute bottom-0 left-3 px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] shadow-md flex items-center gap-1.5">
        <BarChart3 className="w-3.5 h-3.5 text-[var(--success)]" />
        <span className="text-xs font-semibold text-[var(--text)]">6-Month Trends</span>
      </div>
    </div>
  );
}

function SyncSecurityGraphic() {
  return (
    <div className="relative w-full max-w-[300px] sm:max-w-[330px] mx-auto h-[215px] sm:h-[235px] flex items-center justify-center select-none">
      <div
        className="absolute w-44 h-44 rounded-full blur-3xl opacity-25 animate-pulse"
        style={{ background: 'var(--primary)' }}
      />

      <svg
        viewBox="0 0 320 220"
        fill="none"
        className="relative w-full h-full drop-shadow-md animate-scale-pop"
        aria-hidden="true"
      >
        {/* Flowing sync arcs */}
        <path
          d="M92 126 C110 74, 134 62, 160 62"
          stroke="var(--primary)"
          strokeWidth="2.5"
          strokeDasharray="6 6"
          strokeLinecap="round"
          className="animate-dash-flow"
        />
        <path
          d="M228 126 C210 74, 186 62, 160 62"
          stroke="#15803D"
          strokeWidth="2.5"
          strokeDasharray="6 6"
          strokeLinecap="round"
          className="animate-dash-flow"
        />

        {/* Center Cloud Shield Circle */}
        <circle cx="160" cy="64" r="32" fill="var(--surface)" stroke="var(--primary)" strokeWidth="2.5" />
        <path
          d="M160 46 L174 52 V63 C174 72 168 79 160 82 C152 79 146 72 146 63 V52 L160 46 Z"
          fill="var(--primary)"
          fillOpacity="0.18"
          stroke="var(--primary)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M154 64 L158.5 68.5 L167 59.5"
          stroke="var(--primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Left Phone Device */}
        <rect
          x="44"
          y="108"
          width="66"
          height="92"
          rx="12"
          fill="var(--surface)"
          stroke="var(--border-strong)"
          strokeWidth="2"
        />
        <rect x="65" y="114" width="24" height="3.5" rx="1.75" fill="var(--border-strong)" />
        <rect x="52" y="126" width="50" height="22" rx="6" fill="var(--primary)" fillOpacity="0.16" />
        <rect x="52" y="154" width="50" height="12" rx="4" fill="var(--surface-elevated)" />
        <rect x="52" y="172" width="34" height="12" rx="4" fill="#15803D" fillOpacity="0.18" />

        {/* Right Laptop Device */}
        <rect
          x="196"
          y="116"
          width="88"
          height="64"
          rx="9"
          fill="var(--surface)"
          stroke="var(--border-strong)"
          strokeWidth="2"
        />
        <rect x="184" y="180" width="112" height="10" rx="5" fill="var(--border-strong)" />
        <rect x="206" y="128" width="68" height="18" rx="5" fill="var(--primary)" fillOpacity="0.16" />
        <rect x="206" y="152" width="32" height="18" rx="5" fill="#15803D" fillOpacity="0.18" />
        <rect x="242" y="152" width="32" height="18" rx="5" fill="var(--surface-elevated)" />
      </svg>

      {/* Floating PIN Lock pill */}
      <div className="animate-float-slow absolute top-1 left-2 px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] shadow-md flex items-center gap-1.5">
        <Lock className="w-3.5 h-3.5 text-[var(--primary)]" />
        <span className="text-xs font-semibold text-[var(--text)]">4-Digit PIN</span>
      </div>

      {/* Floating Offline + Cloud pill */}
      <div className="animate-float-reverse absolute top-1 right-2 px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] shadow-md flex items-center gap-1.5">
        <Cloud className="w-3.5 h-3.5 text-[var(--success)]" />
        <span className="text-xs font-semibold text-[var(--text)]">Auto Cloud Sync</span>
      </div>
    </div>
  );
}

interface WelcomeScreenProps {
  onComplete: () => void;
}

export function WelcomeScreen({ onComplete }: WelcomeScreenProps) {
  const { activeBusiness, updatePreferences, firebaseUser, signInWithGoogle, authLoading, authError, isFirebaseReady } = useAuth();
  const { language, setLanguage } = useI18n();
  const { mode, setMode } = useTheme();
  const [step, setStep] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const totalSteps = 4;
  const currency = activeBusiness?.currency || 'USD';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setStep((s) => Math.min(totalSteps - 1, s + 1));
      } else if (e.key === 'ArrowLeft') {
        setStep((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const finish = () => {
    markWelcomeSeen();
    onComplete();
  };

  const handleGoogleStart = async () => {
    const ok = await signInWithGoogle();
    if (ok) {
      markWelcomeSeen();
      onComplete();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = touchStartX.current - endX;
    touchStartX.current = null;
    if (Math.abs(delta) > 48) {
      if (delta > 0 && step < totalSteps - 1) setStep((s) => s + 1);
      if (delta < 0 && step > 0) setStep((s) => s - 1);
    }
  };

  const slides = [
    {
      badge: 'Daily Cashbook & Wallets',
      title: 'Every Dollar Tracked in Seconds',
      description:
        'Record Cash In (+), Cash Out (−), and Wallet Transfers with live running balances. Organize separate Cashbooks for Personal, Family, or Shop.',
      highlights: [
        { icon: Wallet, text: 'Cash, Bank, EVC Plus, Zaad & more' },
        { icon: BookOpen, text: 'Separate Cashbooks with instant switch' },
      ],
      graphic: <CashbookGraphic />,
    },
    {
      badge: 'Visual Insights & Goals',
      title: 'See Where Your Money Goes',
      description:
        'Interactive 6-month Cash In vs Cash Out trends, category breakdown charts, monthly budget alerts, savings goals, and IOU tracking — all automatic.',
      highlights: [
        { icon: BarChart3, text: '6-month trend & category donut charts' },
        { icon: Target, text: 'Monthly budgets, savings goals & IOUs' },
      ],
      graphic: <AnalyticsGraphic />,
    },
    {
      badge: 'Offline-First & Protected',
      title: 'Private by Default. Sync Anywhere.',
      description:
        'Works 100% offline on phone and desktop. Optionally sign in with Google to sync securely across your devices, lock with a 4-digit PIN, and export PDF/Excel.',
      highlights: [
        { icon: ShieldCheck, text: 'PIN lock & one-tap Privacy Mode' },
        { icon: Cloud, text: 'Multi-user Google Cloud Sync & PDF/CSV' },
      ],
      graphic: <SyncSecurityGraphic />,
    },
  ];

  const isSetupSlide = step === totalSteps - 1;

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--bg)] text-[var(--text)] overflow-y-auto overscroll-contain flex flex-col"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Decorative ambient background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -top-24 -left-24 w-72 h-72 rounded-full blur-3xl opacity-20 animate-float-slow"
          style={{ background: 'var(--primary)' }}
        />
        <div
          className="absolute -bottom-24 -right-24 w-80 h-80 rounded-full blur-3xl opacity-15 animate-float-reverse"
          style={{ background: 'var(--success)' }}
        />
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-10 flex items-center justify-between px-4 sm:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2 max-w-4xl w-full mx-auto">
        <div className="flex items-center gap-2.5">
          <BrandLogo className="w-8 h-8" />
          <div>
            <div className="font-display text-base font-bold leading-tight tracking-tight">Hisaably</div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--primary)]">
              Smart Cashbook
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={finish}
          className="px-3 py-1.5 rounded-full text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] transition-colors"
        >
          Skip
        </button>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-8 py-4 max-w-2xl w-full mx-auto">
        {!isSetupSlide ? (
          <div key={step} className="w-full space-y-5 animate-scale-pop">
            {/* Animated Graphic */}
            <div>{slides[step].graphic}</div>

            {/* Copy & Feature Highlights */}
            <div className="text-center space-y-2.5 max-w-lg mx-auto">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                {slides[step].badge}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)] leading-tight">
                {slides[step].title}
              </h1>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {slides[step].description}
              </p>
            </div>

            {/* Mini Highlight Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-lg mx-auto pt-1">
              {slides[step].highlights.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.text}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-left shadow-xs"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-semibold text-[var(--text)] leading-snug">
                      {item.text}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div key="setup" className="w-full space-y-4 animate-scale-pop">
            <div className="text-center space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                Quick Personalization
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Make Hisaably Yours
              </h1>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                Pick your currency, theme, and language — you can change these anytime in Settings.
              </p>
            </div>

            {/* Setup Card */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-4 shadow-sm">
              {/* Currency */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5 text-[var(--primary)]" />
                  Default Currency
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {CURRENCY_CHOICES.map((c) => {
                    const active = currency === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => void updatePreferences({ currency: c.code })}
                        className={`px-2 py-2 rounded-lg border text-xs font-semibold transition-all flex flex-col items-center ${active
                          ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                          : 'border-[var(--border)] bg-[var(--surface-elevated)]/60 text-[var(--text-secondary)] hover:text-[var(--text)]'
                          }`}
                      >
                        <span className="font-bold">{c.code}</span>
                        <span className="text-[10px] opacity-75">{c.symbol}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Theme Picker (Live Preview!) */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[var(--primary)]" />
                  App Theme (Live Preview)
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {THEME_OPTIONS.map((opt) => {
                    const active = mode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMode(opt.id as ThemeMode)}
                        className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all ${active
                          ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                          : 'border-[var(--border)] bg-[var(--surface-elevated)]/60 text-[var(--text-secondary)]'
                          }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                          style={{ background: opt.swatch }}
                        />
                        <span className="truncate">{opt.label.split(' ')[0]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Language */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[var(--primary)]" />
                  Language
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {LANGUAGE_CHOICES.map((lang) => {
                    const active = language === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => setLanguage(lang.code)}
                        className={`py-2 rounded-lg border text-xs font-semibold transition-all ${active
                          ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                          : 'border-[var(--border)] bg-[var(--surface-elevated)]/60 text-[var(--text-secondary)]'
                          }`}
                      >
                        {lang.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={finish}
                className="w-full h-11 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-sm font-bold shadow-md transition-all active:scale-[0.99] flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                Start Using Hisaably
              </button>

              {isFirebaseReady && !firebaseUser && (
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void handleGoogleStart()}
                  className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-elevated)] text-[var(--text)] text-xs font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Cloud className="w-4 h-4 text-[var(--primary)]" />
                  {authLoading ? 'Signing in...' : 'Continue with Google for Cloud Sync'}
                </button>
              )}

              {authError && (
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-[var(--danger)] text-center">
                  {authError}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Stepper & Controls */}
      <footer className="relative z-10 px-4 sm:px-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 max-w-2xl w-full mx-auto flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold text-[var(--text-secondary)] disabled:opacity-35 disabled:pointer-events-none hover:text-[var(--text)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>

        {/* Progress Dots */}
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Welcome slides">
          {Array.from({ length: totalSteps }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={step === idx}
              aria-label={`Slide ${idx + 1}`}
              onClick={() => setStep(idx)}
              className={`h-2 rounded-full transition-all duration-300 ${step === idx
                ? 'w-7 bg-[var(--primary)]'
                : 'w-2 bg-[var(--border-strong)]/60 hover:bg-[var(--border-strong)]'
                }`}
            />
          ))}
        </div>

        {!isSetupSlide ? (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(totalSteps - 1, s + 1))}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-semibold shadow-sm transition-colors"
          >
            Next
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={finish}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-semibold shadow-sm transition-colors"
          >
            Done
            <Check className="w-3.5 h-3.5" />
          </button>
        )}
      </footer>
    </div>
  );
}
