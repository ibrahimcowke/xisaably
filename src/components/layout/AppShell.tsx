import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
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
  Wallet,
  Wifi,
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
import { BrandLogo } from '../ui/BrandLogo';
import { Dialog, SearchBar } from '../ui/Primitives';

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
  } = useWorkspace();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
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
            More
          </div>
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
                {firebaseUser.photoURL ? (
                  <img
                    src={firebaseUser.photoURL}
                    alt={firebaseUser.displayName || 'User'}
                    className="w-6 h-6 rounded-full shrink-0"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center text-xs font-bold shrink-0">
                    {(firebaseUser.displayName || 'U').slice(0, 1)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{firebaseUser.displayName}</div>
                  <div className="text-[10px] text-[var(--text-muted)] truncate">{firebaseUser.email}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void signOutGoogle()}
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
        <header className="sticky top-0 z-20 min-h-14 pt-[env(safe-area-inset-top)] border-b border-[var(--border)] bg-[var(--surface)] px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-2 sm:gap-3 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="lg:hidden flex items-center gap-2 shrink-0">
              <BrandLogo className="w-7 h-7 shrink-0" />
              <span className="hidden sm:inline font-display font-bold text-sm">{t('app.name')}</span>
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden md:flex items-center justify-between gap-2 h-8 w-44 lg:w-64 xl:w-80 px-3 rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] transition-colors"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Search income, expenses, goals, IOUs...</span>
              </span>
              <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono-num rounded-[4px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="inline-flex items-center gap-1 h-8 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)]">
              <BookOpen className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
              <select
                aria-label="Active Book"
                value={activeBookId}
                onChange={(e) => setActiveBookId(e.target.value)}
                className="bg-transparent text-xs font-medium text-[var(--text)] focus:outline-none max-w-[130px] sm:max-w-[165px] lg:max-w-[180px]"
              >
                {cashBooks.map((book) => (
                  <option key={book.id} value={book.id}>
                    {book.name}
                  </option>
                ))}
                {cashBooks.length > 1 && <option value="all">All Books</option>}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setPrivacyMode((v) => !v)}
              aria-label={privacyMode ? 'Show balances' : 'Hide balances'}
              title={privacyMode ? 'Show balances' : 'Hide balances (Privacy Mode)'}
              className={`w-8 h-8 rounded-[6px] flex items-center justify-center border transition-colors ${
                privacyMode
                  ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                  : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className="md:hidden w-8 h-8 rounded-[6px] flex items-center justify-center border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]"
            >
              <Search className="w-4 h-4" />
            </button>

            <span
              className="hidden md:inline-flex h-8 px-2.5 rounded-[6px] border border-[var(--border)] text-xs font-medium items-center gap-1.5 text-[var(--text-secondary)]"
              title={isOnline ? 'Local & Synced' : 'Offline Mode'}
            >
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 text-[var(--success)]" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-[var(--warning)]" />
              )}
              <span className="hidden lg:inline">{isOnline ? 'Ready' : 'Offline'}</span>
            </span>

            <select
              aria-label="Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="hidden sm:block h-8 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-medium text-[var(--text)]"
            >
              <option value="en">EN</option>
              <option value="so">SO</option>
              <option value="ar">AR</option>
            </select>

            <div className="hidden md:inline-flex items-center gap-1 h-8 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)]">
              <Palette className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
              <select
                aria-label="Theme"
                value={mode}
                onChange={(e) => setMode(e.target.value as ThemeMode)}
                className="bg-transparent text-xs font-medium text-[var(--text)] focus:outline-none"
              >
                {THEME_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <NavLink
              to="/settings"
              aria-label="Profile & Settings"
              className={({ isActive }) =>
                `lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-full border transition-colors overflow-hidden ${isActive
                  ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/25'
                  : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--primary)]'
                }`
              }
            >
              {firebaseUser?.photoURL ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={firebaseUser.displayName || 'Profile'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="w-full h-full flex items-center justify-center bg-[var(--primary-soft)] text-[var(--primary)] text-xs font-bold">
                  {(firebaseUser?.displayName || user?.name || 'P').slice(0, 1).toUpperCase()}
                </span>
              )}
            </NavLink>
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

      {/* Mobile & Tablet Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 min-h-[60px] pb-[env(safe-area-inset-bottom)] border-t border-[var(--border)] bg-[var(--surface)] flex items-center justify-around px-1 no-print"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={`flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 rounded-[6px] min-h-[44px] active:scale-95 transition-transform ${active ? 'text-[var(--primary)] font-semibold' : 'text-[var(--text-secondary)]'
                }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-[10px] sm:text-[11px] truncate max-w-full">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Global Search */}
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
    </div>
  );
}
