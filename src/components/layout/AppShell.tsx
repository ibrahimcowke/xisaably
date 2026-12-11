import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Check,
  ChevronDown,
  CreditCard,
  Eye,
  EyeOff,
  Home,
  Landmark,
  LogIn,
  LogOut,
  Palette,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Wallet,
  WifiOff,
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { THEME_OPTIONS, useTheme } from '../../app/providers/ThemeProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import { formatMoney } from '../../lib/formatting/money';
import { usePwaUpdate } from '../../services/pwa/pwa';
import type { CurrencyCode, LanguageCode, ThemeMode } from '../../types/domain';
import { AiAssistantDrawer } from '../ai/AiAssistantDrawer';
import { SignOutWarningDialog } from '../security/SignOutWarningDialog';
import { BrandLogo } from '../ui/BrandLogo';
import { Dialog, SearchBar } from '../ui/Primitives';
import { ProfileAvatar } from '../ui/ProfileAvatar';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, activeBusiness, updatePreferences, firebaseUser, authError, signInWithGoogle, signOutGoogle } = useAuth();
  const { t, language, setLanguage } = useI18n();
  const { mode, setMode } = useTheme();
  const {
    personalTransactions,
    personalGoals,
    personalDebts,
    cashBooks,
    activeBookId,
    setActiveBookId,
    isOnline,
    syncCloudNow,
    lastCloudSyncAt,
  } = useWorkspace();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [bookMenuOpen, setBookMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [logoutWarningOpen, setLogoutWarningOpen] = useState(false);
  const { updateAvailable, applyUpdate } = usePwaUpdate();
  const [privacyMode, setPrivacyMode] = useState(() => {
    try {
      return localStorage.getItem('hisaably_privacy_mode') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('privacy-mode', privacyMode);
    try {
      localStorage.setItem('hisaably_privacy_mode', privacyMode ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [privacyMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navItems = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/transactions', label: 'Transactions', icon: CreditCard },
    { to: '/budgets', label: 'Budgets', icon: Wallet },
    { to: '/goals', label: 'Goals & IOUs', icon: Landmark },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  ];

  const pageLabel =
    location.pathname === '/'
      ? 'Dashboard'
      : location.pathname.startsWith('/transactions')
        ? 'Transactions'
        : location.pathname.startsWith('/budgets')
          ? 'Budgets'
          : location.pathname.startsWith('/goals')
            ? 'Goals & IOUs'
            : location.pathname.startsWith('/analytics')
              ? 'Reports'
              : location.pathname.startsWith('/ai')
                ? 'Hisaably AI'
                : location.pathname.startsWith('/settings')
                  ? 'Settings'
                  : 'Dashboard';

  const currency = activeBusiness?.currency || 'USD';

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { txs: [], goals: [], debts: [] };
    return {
      txs: personalTransactions
        .filter(
          (tx) =>
            tx.title.toLowerCase().includes(q) ||
            tx.category.toLowerCase().includes(q) ||
            tx.accountName.toLowerCase().includes(q)
        )
        .slice(0, 6),
      goals: personalGoals.filter((g) => g.name.toLowerCase().includes(q)).slice(0, 4),
      debts: personalDebts.filter((d) => d.personName.toLowerCase().includes(q)).slice(0, 4),
    };
  }, [searchQuery, personalTransactions, personalGoals, personalDebts]);

  const navLinkClass = (active: boolean) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${active
      ? 'bg-[var(--surface)] text-[var(--text)] font-semibold shadow-xs border border-[var(--border)]'
      : 'text-[var(--text-secondary)] hover:bg-[var(--surface)]/70 hover:text-[var(--text)]'
    }`;

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row bg-[var(--bg)] text-[var(--text)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 border-e border-[var(--border)] bg-[var(--sidebar-bg,var(--surface-elevated))] z-30 no-print">
        <div className="h-14 flex items-center gap-2.5 px-4">
          <BrandLogo className="w-8 h-8 shrink-0" />
          <div>
            <div className="font-display font-bold text-base tracking-tight leading-none text-[var(--text)]">
              {t('app.name')}
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
            return (
              <NavLink key={item.to} to={item.to} className={navLinkClass(active)}>
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[var(--primary)]' : ''}`} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          <div className="pt-4 pb-1 px-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Assistant &amp; Settings
          </div>
          <NavLink to="/ai" className={navLinkClass(location.pathname.startsWith('/ai'))}>
            <Sparkles
              className={`w-4 h-4 shrink-0 ${location.pathname.startsWith('/ai') ? 'text-[var(--primary)]' : 'text-[var(--primary)]/80'
                }`}
            />
            <span className="flex-1">Hisaably AI</span>
            <span className="px-1.5 py-0.5 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] text-[10px] font-bold">
              AI
            </span>
          </NavLink>
          <NavLink to="/settings" className={navLinkClass(location.pathname.startsWith('/settings'))}>
            <Settings
              className={`w-4 h-4 shrink-0 ${location.pathname.startsWith('/settings') ? 'text-[var(--primary)]' : ''
                }`}
            />
            <span>Settings</span>
          </NavLink>
        </nav>

        <div className="p-3 border-t border-[var(--border)] space-y-2.5">
          {firebaseUser ? (
            <div className="flex items-center justify-between gap-2 p-2 rounded-[6px] border border-[var(--border)] bg-[var(--surface)]">
              <div className="flex items-center gap-2 min-w-0">
                <ProfileAvatar
                  firebaseUser={firebaseUser}
                  name={firebaseUser.displayName || 'User'}
                  className="w-6 h-6 rounded-full shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{firebaseUser.displayName}</div>
                  <div className="text-[10px] text-[var(--text-muted)] truncate">{firebaseUser.email}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLogoutWarningOpen(true)}
                title="Sign out"
                className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)]"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)] text-xs font-semibold flex items-center justify-center gap-1.5 text-[var(--text)]"
            >
              <LogIn className="w-3.5 h-3.5 text-[var(--primary)]" />
              Sign in with Google
            </button>
          )}
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[var(--text-muted)]">Currency</span>
            <select
              aria-label="Currency"
              value={currency}
              onChange={(e) => void updatePreferences({ currency: e.target.value as CurrencyCode })}
              className="h-8 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold"
            >
              <option value="USD">USD ($)</option>
              <option value="SOS">SOS (Sh)</option>
              <option value="KES">KES (KSh)</option>
              <option value="ETB">ETB (Br)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="AED">AED</option>
              <option value="SAR">SAR</option>
            </select>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:ps-60 flex flex-col min-h-[100dvh] min-w-0 pb-20 lg:pb-6">
        <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top)] border-b border-[var(--border)]/80 bg-[var(--surface)]/88 backdrop-blur-md no-print">
          <div className="h-[58px] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
            {/* Left: Clean Icon-Only Logo (Mobile) / Logo + Page Context (Tablet) / Command Search (Desktop) */}
            <div className="flex items-center gap-2 sm:gap-3.5 min-w-0 flex-1">
              {/* Mobile (< sm): Clean Brand Icon Only (no text clutter) */}
              <NavLink to="/" className="sm:hidden shrink-0" aria-label={t('app.name')}>
                <BrandLogo className="w-9 h-9 shadow-xs" />
              </NavLink>

              {/* Tablet (sm..lg): Logo + App Name + Page Context */}
              <NavLink to="/" className="hidden sm:flex lg:hidden items-center gap-2.5 min-w-0 shrink-0">
                <BrandLogo className="w-8 h-8 shrink-0 shadow-xs" />
                <div className="min-w-0 leading-tight">
                  <div className="font-display font-bold text-sm text-[var(--text)] truncate">
                    {t('app.name')}
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--primary)] truncate">
                    {pageLabel}
                  </div>
                </div>
              </NavLink>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="hidden md:flex items-center justify-between gap-2 h-9 w-full max-w-[320px] lg:max-w-[360px] px-3.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)]/80 text-xs text-[var(--text-muted)] hover:border-[var(--primary)]/50 hover:bg-[var(--surface-elevated)] transition-all"
              >
                <span className="flex items-center gap-2 truncate">
                  <Search className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                  <span className="truncate">Search transactions, goals, IOUs...</span>
                </span>
                <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono-num rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] shrink-0">
                  Ctrl K
                </kbd>
              </button>
            </div>

            {/* Right: Mobile Icon-First Controls / Desktop Pill Controls + Profile Avatar */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Mobile (< sm): Clean Cashbook Icon Button + Popover */}
              <div className="sm:hidden relative">
                <button
                  type="button"
                  onClick={() => setBookMenuOpen((v) => !v)}
                  aria-label="Switch Cashbook"
                  aria-expanded={bookMenuOpen}
                  title="Switch Cashbook"
                  className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all ${
                    bookMenuOpen
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-white shadow-xs'
                      : 'border-[var(--primary)]/25 bg-[var(--primary-soft)]/80 text-[var(--primary)]'
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                </button>

                {bookMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setBookMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl p-1.5 z-40 animate-fade-slide">
                      <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Cashbooks
                      </div>
                      {cashBooks.map((book) => {
                        const active = activeBookId === book.id;
                        return (
                          <button
                            key={book.id}
                            type="button"
                            onClick={() => {
                              setActiveBookId(book.id);
                              setBookMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                                : 'text-[var(--text)] hover:bg-[var(--surface-elevated)]'
                            }`}
                          >
                            <span className="truncate">{book.name}</span>
                            {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                      {cashBooks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveBookId('all');
                            setBookMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                            activeBookId === 'all'
                              ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                              : 'text-[var(--text)] hover:bg-[var(--surface-elevated)]'
                          }`}
                        >
                          <span>All Books</span>
                          {activeBookId === 'all' && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Active Cashbook Pill (Tablet & Desktop) */}
              <div className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-[var(--primary)]/25 bg-[var(--primary-soft)]/70 hover:bg-[var(--primary-soft)] transition-colors">
                <BookOpen className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                <select
                  aria-label="Active Book"
                  value={activeBookId}
                  onChange={(e) => setActiveBookId(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-[var(--text)] focus:outline-none max-w-[155px] lg:max-w-[175px] cursor-pointer"
                >
                  {cashBooks.map((book) => (
                    <option key={book.id} value={book.id}>
                      {book.name}
                    </option>
                  ))}
                  {cashBooks.length > 1 && <option value="all">All Books</option>}
                </select>
              </div>

              {/* Hisaably AI Assistant Trigger */}
              <button
                type="button"
                onClick={() => setAiOpen(true)}
                aria-label="Hisaably AI Assistant"
                title="Hisaably AI Assistant"
                className="w-9 h-9 rounded-full flex items-center justify-center border border-[var(--primary)]/30 bg-[var(--primary-soft)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white transition-all shadow-xs"
              >
                <Sparkles className="w-4 h-4" />
              </button>

              {/* Compact Utility Icon Buttons */}
              <button
                type="button"
                onClick={() => setPrivacyMode((v) => !v)}
                aria-label={privacyMode ? 'Show balances' : 'Hide balances'}
                title={privacyMode ? 'Show balances' : 'Hide balances (Privacy Mode)'}
                className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all ${
                  privacyMode
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)] shadow-xs'
                    : 'border-[var(--border)] bg-[var(--surface-elevated)]/80 text-[var(--text-secondary)] hover:text-[var(--text)] hover:border-[var(--border-strong)]'
                }`}
              >
                {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search"
                className="md:hidden w-9 h-9 rounded-full flex items-center justify-center border border-[var(--border)] bg-[var(--surface-elevated)]/80 text-[var(--text-secondary)] hover:text-[var(--text)]"
              >
                <Search className="w-4 h-4" />
              </button>

              {/* Custom Theme Picker Popover (readable in all Light & Dark themes) */}
              <div className="hidden md:block relative">
                <button
                  type="button"
                  onClick={() => setThemeMenuOpen((v) => !v)}
                  aria-label="Theme"
                  aria-expanded={themeMenuOpen}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)]/80 hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text)] transition-colors cursor-pointer"
                >
                  <Palette className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                  <span className="max-w-[110px] truncate">
                    {THEME_OPTIONS.find((o) => o.id === mode)?.label || 'Theme'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                </button>

                {themeMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setThemeMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-56 max-h-80 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl p-1.5 z-40 animate-fade-slide">
                      <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        App Themes ({THEME_OPTIONS.length})
                      </div>
                      {THEME_OPTIONS.map((opt) => {
                        const active = mode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setMode(opt.id as ThemeMode);
                              setThemeMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                                : 'text-[var(--text)] hover:bg-[var(--surface-elevated)]'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-4 h-4 rounded-full border border-black/20 shrink-0 flex items-center justify-center"
                                style={{ backgroundColor: opt.bg }}
                              >
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: opt.swatch }}
                                />
                              </span>
                              <span className="truncate">{opt.label}</span>
                            </span>
                            {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              <select
                aria-label="Language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="hidden sm:block h-9 px-2.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)]/80 text-xs font-semibold text-[var(--text)] hover:border-[var(--border-strong)] cursor-pointer"
              >
                <option value="en">EN</option>
                <option value="so">SO</option>
                <option value="ar">AR</option>
              </select>

              {/* Profile Avatar with Live Online/Offline Status Dot */}
              <NavLink
                to="/settings"
                aria-label="Profile & Settings"
                title={`${firebaseUser?.displayName || user?.name || 'Profile'} (${isOnline ? 'Online' : 'Offline'})`}
                className={({ isActive }) =>
                  `relative inline-flex items-center justify-center w-9 h-9 rounded-full border-2 transition-all shrink-0 ${isActive
                    ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20'
                    : 'border-[var(--border)] hover:border-[var(--primary)]/60'
                  }`
                }
              >
                <span className="w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-[var(--primary-soft)]">
                  <ProfileAvatar
                    firebaseUser={firebaseUser}
                    name={firebaseUser?.displayName || user?.name || 'P'}
                    className="w-full h-full rounded-full"
                    initialClassName="text-[var(--primary)] text-xs font-bold"
                  />
                </span>
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[var(--surface)] ${
                    isOnline ? 'bg-[var(--success)]' : 'bg-[var(--warning)]'
                  }`}
                />
              </NavLink>
            </div>
          </div>
        </header>

        {authError && (
          <div className="bg-red-500/10 border-b border-red-500/30 px-3 py-1.5 text-center text-xs font-medium text-[var(--danger)] no-print">
            {authError}
          </div>
        )}

        {!isOnline && (
          <div className="bg-amber-500/15 border-b border-amber-500/30 px-3 py-1.5 text-center text-[11px] font-medium text-[var(--warning)] flex items-center justify-center gap-1.5 no-print">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Offline mode — your entries are saved locally and will sync when back online.</span>
          </div>
        )}

        {updateAvailable && (
          <div className="bg-[var(--primary-soft)] border-b border-[var(--primary)]/30 px-3 py-1.5 text-center text-xs font-medium text-[var(--text)] flex items-center justify-center gap-2 no-print">
            <RefreshCw className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
            <span>A new version of Hisaably is ready.</span>
            <button
              type="button"
              onClick={applyUpdate}
              className="px-2 py-0.5 rounded-[4px] bg-[var(--primary)] text-white text-[11px] font-semibold"
            >
              Update Now
            </button>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-5 pb-28 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile & Tablet Floating Icon-Only Pill Dock */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 px-4 sm:px-6 pb-[max(12px,env(safe-area-inset-bottom))] pt-1 pointer-events-none no-print">
        <nav
          aria-label="Mobile Navigation"
          className="pointer-events-auto max-w-[320px] mx-auto rounded-full border border-[var(--border)]/90 bg-[var(--surface)]/92 backdrop-blur-lg shadow-[0_8px_28px_rgba(15,23,42,0.16)] px-2 py-1.5 flex items-center justify-between gap-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);

            return (
              <NavLink
                key={item.to}
                to={item.to}
                aria-label={item.label}
                title={item.label}
                className={`relative flex-1 h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 ${
                  active
                    ? 'bg-[var(--primary)] text-white shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)]/70'
                }`}
              >
                <Icon
                  className={`w-[21px] h-[21px] shrink-0 transition-transform duration-200 ${
                    active ? 'scale-105' : ''
                  }`}
                  strokeWidth={active ? 2.3 : 1.9}
                />
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Global Search */}
      <AiAssistantDrawer open={aiOpen} onClose={() => setAiOpen(false)} />
      <Dialog open={searchOpen} onClose={() => setSearchOpen(false)} title="Search Personal Finance" maxWidth="max-w-xl">
        <div className="space-y-4">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search income, expenses, categories, goals, or IOUs..."
          />
          {!searchQuery.trim() ? (
            <p className="text-xs text-[var(--text-muted)] text-center py-6">
              Type to search your personal transactions, savings goals, and IOUs.
            </p>
          ) : (
            <div className="space-y-4 max-h-[55vh] overflow-y-auto">
              {searchResults.txs.length > 0 && (
                <div>
                  <div className="text-xs font-semibold uppercase text-[var(--text-muted)] mb-1.5">
                    Transactions
                  </div>
                  <div className="space-y-1">
                    {searchResults.txs.map((tx) => (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate('/transactions');
                        }}
                        className="w-full text-start px-3 py-2 rounded-xl hover:bg-[var(--surface-elevated)] flex items-center justify-between text-sm"
                      >
                        <div>
                          <span className="font-medium">{tx.title}</span>
                          <span className="text-xs text-[var(--text-muted)] ms-2">{tx.category}</span>
                        </div>
                        <span className="font-semibold tabular-nums">
                          {formatMoney(tx.amount, currency)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.goals.length > 0 && (
                <div>
                  <div className="text-xs font-semibold uppercase text-[var(--text-muted)] mb-1.5">
                    Savings Goals
                  </div>
                  <div className="space-y-1">
                    {searchResults.goals.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate('/goals');
                        }}
                        className="w-full text-start px-3 py-2 rounded-xl hover:bg-[var(--surface-elevated)] flex items-center justify-between text-sm"
                      >
                        <span className="font-medium">{g.name}</span>
                        <span className="text-xs tabular-nums">
                          {formatMoney(g.savedAmount, currency)} / {formatMoney(g.targetAmount, currency)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.debts.length > 0 && (
                <div>
                  <div className="text-xs font-semibold uppercase text-[var(--text-muted)] mb-1.5">
                    Personal IOUs
                  </div>
                  <div className="space-y-1">
                    {searchResults.debts.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate('/goals');
                        }}
                        className="w-full text-start px-3 py-2 rounded-xl hover:bg-[var(--surface-elevated)] flex items-center justify-between text-sm"
                      >
                        <span className="font-medium">{d.personName}</span>
                        <span className="text-xs tabular-nums">
                          {formatMoney(d.amount - d.paidAmount, currency)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </Dialog>

      <SignOutWarningDialog
        open={logoutWarningOpen}
        mode="signout"
        email={firebaseUser?.email}
        lastSyncedAt={lastCloudSyncAt}
        onClose={() => setLogoutWarningOpen(false)}
        onSyncAndProceed={async () => {
          await syncCloudNow();
          await signOutGoogle();
        }}
        onProceedWithoutSync={async () => {
          await signOutGoogle();
        }}
      />
    </div>
  );
}
