import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CreditCard,
  FileCheck2,
  FileText,
  Home,
  Landmark,
  LayoutGrid,
  Moon,
  Package,
  Plus,
  Receipt,
  Repeat,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Truck,
  User as UserIcon,
  Users,
  Wallet,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { useTheme } from '../../app/providers/ThemeProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import { formatMoney } from '../../lib/formatting/money';
import type { LanguageCode } from '../../types/domain';
import { Dialog, SearchBar } from '../ui/Primitives';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, businesses, activeBusiness, switchBusiness, switchRole } = useAuth();
  const { t, language, setLanguage } = useI18n();
  const { resolved, setMode } = useTheme();
  const { customers, vendors, products, transactions, notifications, isOnline, pendingSyncCount, syncNow } =
    useWorkspace();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);

  const isCustomer = user?.role === 'customer';
  const isStaff = user?.role === 'staff';

  const sellerPrimaryNav = [
    { to: '/', label: t('nav.home'), icon: Home },
    { to: '/sales', label: t('nav.sales'), icon: Receipt },
    { to: '/inventory', label: t('nav.inventory'), icon: Package },
    { to: '/customers', label: t('nav.customers'), icon: Users },
    { to: '/more', label: t('nav.more'), icon: LayoutGrid },
  ];

  const sellerSecondaryNav = [
    { to: '/purchases', label: t('nav.purchases'), icon: ShoppingBag },
    { to: '/vendors', label: t('nav.vendors'), icon: Truck },
    { to: '/expenses', label: t('nav.expenses'), icon: CreditCard },
    { to: '/cashbook', label: t('nav.cashbook'), icon: BookOpen },
    { to: '/accounts', label: t('nav.accounts'), icon: Wallet },
    { to: '/checks', label: 'Checks & Deposits', icon: FileCheck2 },
    { to: '/receivables', label: t('nav.receivables'), icon: Users },
    { to: '/payables', label: t('nav.payables'), icon: Truck },
    ...(!isStaff
      ? [
          { to: '/capital', label: t('nav.capital'), icon: Landmark },
          { to: '/reports', label: t('nav.reports'), icon: BarChart3 },
          { to: '/audit', label: t('nav.audit'), icon: ShieldCheck },
          { to: '/settings', label: t('nav.settings'), icon: Settings },
        ]
      : []),
  ];

  const customerNav = [
    { to: '/portal', label: t('cnav.home'), icon: Home },
    { to: '/portal/purchases', label: t('cnav.purchases'), icon: ShoppingBag },
    { to: '/portal/payments', label: t('cnav.payments'), icon: CreditCard },
    { to: '/portal/statement', label: t('cnav.statement'), icon: FileText },
    { to: '/portal/profile', label: t('cnav.profile'), icon: UserIcon },
  ];

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !activeBusiness) return { customers: [], products: [], vendors: [], transactions: [] };

    return {
      customers: customers
        .filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.phone.toLowerCase().includes(q) ||
            c.code.toLowerCase().includes(q)
        )
        .slice(0, 5),
      products: products
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            (p.barcode || '').toLowerCase().includes(q)
        )
        .slice(0, 5),
      vendors: vendors
        .filter((v) => v.name.toLowerCase().includes(q) || v.phone.toLowerCase().includes(q))
        .slice(0, 4),
      transactions: transactions
        .filter(
          (tx) =>
            tx.referenceNumber.toLowerCase().includes(q) ||
            (tx.customerName || '').toLowerCase().includes(q) ||
            (tx.vendorName || '').toLowerCase().includes(q) ||
            (tx.notes || '').toLowerCase().includes(q)
        )
        .slice(0, 6),
    };
  }, [searchQuery, activeBusiness, customers, products, vendors, transactions]);

  const navLinkClass = (active: boolean) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
      active
        ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-semibold'
        : 'text-[var(--text-secondary)] hover:bg-[var(--border)]/40 hover:text-[var(--text)]'
    }`;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--bg)] text-[var(--text)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-e border-[var(--border)] bg-[var(--surface)] z-30 no-print">
        <div className="h-16 flex items-center justify-between px-4 border-b border-[var(--border)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--primary)] text-white flex items-center justify-center font-bold text-base">
              H
            </div>
            <div>
              <div className="font-display font-bold text-base leading-none">{t('app.name')}</div>
              <div className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate max-w-[140px]">
                {activeBusiness?.name}
              </div>
            </div>
          </div>
        </div>

        {/* Business Switcher for Owner */}
        {!isCustomer && businesses.length > 0 && (
          <div className="px-3 pt-3">
            <label className="sr-only">Switch Business</label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-[var(--text-muted)] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={activeBusiness?.id || ''}
                onChange={(e) => void switchBusiness(e.target.value)}
                className="w-full h-9 ps-9 pe-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-medium text-[var(--text)] focus:outline-none focus:border-[var(--primary)]"
              >
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.currency})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {(isCustomer ? customerNav : sellerPrimaryNav.filter((i) => i.to !== '/more')).map((item) => {
            const Icon = item.icon;
            const active =
              item.to === '/' || item.to === '/portal'
                ? location.pathname === item.to
                : location.pathname.startsWith(item.to);
            return (
              <NavLink key={item.to} to={item.to} className={navLinkClass(active)}>
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          {!isCustomer && (
            <>
              <div className="pt-4 pb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Operations & Finance
              </div>
              {sellerSecondaryNav.map((item) => {
                const Icon = item.icon;
                const active = location.pathname.startsWith(item.to);
                return (
                  <NavLink key={item.to} to={item.to} className={navLinkClass(active)}>
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </>
          )}
        </nav>

        <div className="p-3 border-t border-[var(--border)] space-y-2">
          <div className="flex items-center justify-between px-2 text-xs text-[var(--text-secondary)]">
            <span className="truncate font-medium">{user?.name}</span>
            <button
              type="button"
              onClick={() => void switchRole(isCustomer ? 'owner' : 'customer')}
              title={isCustomer ? 'Switch to Seller View' : 'Switch to Customer Portal'}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border)] text-[11px] font-medium hover:border-[var(--primary)] text-[var(--text)]"
            >
              <Repeat className="w-3 h-3" />
              {isCustomer ? 'Seller' : 'Customer'}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:ps-64 flex flex-col min-h-screen pb-20 lg:pb-6">
        {/* TopBar */}
        <header className="sticky top-0 z-20 h-16 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[var(--primary)] text-white flex items-center justify-center font-bold text-sm">
                H
              </div>
              <span className="font-display font-bold text-base truncate max-w-[130px]">
                {activeBusiness?.name || t('app.name')}
              </span>
            </div>

            {!isCustomer && (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="hidden sm:flex items-center gap-2 h-9 w-64 md:w-80 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] transition-colors"
              >
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t('search.placeholder')}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {(isCustomer || isStaff) && (
              <button
                type="button"
                onClick={() => void switchRole('owner')}
                className="h-9 px-2.5 rounded-xl bg-amber-500/12 border border-amber-500/30 text-xs font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-500/20"
              >
                {isCustomer ? 'Customer View • Exit' : 'Cashier View • Exit'}
              </button>
            )}
            {!isCustomer && (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search"
                className="sm:hidden w-9 h-9 rounded-xl flex items-center justify-center border border-[var(--border)] text-[var(--text-secondary)]"
              >
                <Search className="w-4 h-4" />
              </button>
            )}

            {/* Sync / Offline Indicator */}
            <button
              type="button"
              onClick={() => void syncNow()}
              title={isOnline ? t('status.synced') : t('status.pending')}
              className={`h-9 px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 ${
                isOnline && pendingSyncCount === 0
                  ? 'border-[var(--border)] text-[var(--text-secondary)]'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5 text-[var(--success)]" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span className="hidden md:inline">
                {pendingSyncCount > 0 ? `${pendingSyncCount} ${t('status.pending')}` : isOnline ? t('status.synced') : 'Offline'}
              </span>
            </button>

            {/* Language Selector */}
            <select
              aria-label="Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="h-9 px-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-medium text-[var(--text)]"
            >
              <option value="en">EN</option>
              <option value="so">SO</option>
              <option value="ar">AR</option>
            </select>

            {/* Theme Toggle */}
            <button
              type="button"
              aria-label="Toggle Theme"
              onClick={() => setMode(resolved === 'dark' ? 'light' : 'dark')}
              className="w-9 h-9 rounded-xl border border-[var(--border)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]"
            >
              {resolved === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications */}
            {!isCustomer && (
              <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative w-9 h-9 rounded-xl border border-[var(--border)] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]"
                >
                  <Bell className="w-4 h-4" />
                  {notifications.length > 0 && (
                    <span className="absolute top-1.5 end-1.5 w-2 h-2 rounded-full bg-[var(--danger)]" />
                  )}
                </button>

                {notifOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                    <div className="absolute end-0 mt-2 w-80 rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl z-40 p-3 space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] px-1">
                        Notifications
                      </div>
                      {notifications.length === 0 ? (
                        <p className="text-xs text-[var(--text-secondary)] py-4 text-center">
                          No alerts right now.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              if (n.link) navigate(n.link);
                            }}
                            className="w-full text-start p-2.5 rounded-xl hover:bg-[var(--surface-elevated)] border border-[var(--border)] text-xs space-y-0.5"
                          >
                            <div className="font-semibold text-[var(--text)]">{t(n.titleKey)}</div>
                            <div className="text-[var(--text-secondary)]">{n.message}</div>
                          </button>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 w-full max-w-[1400px] mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-6 pb-24 lg:pb-8 animate-fade-slide">
          {children}
        </main>
      </div>

      {/* Mobile Floating Quick Action Button (Seller only) */}
      {!isCustomer && (
        <button
          type="button"
          onClick={() => setQuickOpen(true)}
          aria-label="Quick Actions"
          className="lg:hidden fixed bottom-20 end-4 z-30 w-13 h-13 rounded-2xl bg-[var(--primary)] text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform no-print"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md flex items-center justify-around px-1 no-print"
      >
        {(isCustomer ? customerNav : sellerPrimaryNav).map((item) => {
          const Icon = item.icon;
          const active =
            item.to === '/' || item.to === '/portal'
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-xl min-w-[56px] ${
                active ? 'text-[var(--primary)] font-semibold' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] truncate max-w-[64px]">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Global Search Dialog */}
      <Dialog open={searchOpen} onClose={() => setSearchOpen(false)} title="Global Search" maxWidth="max-w-xl">
        <div className="space-y-4">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder={t('search.placeholder')}
          />

          {!searchQuery.trim() ? (
            <p className="text-xs text-[var(--text-muted)] text-center py-6">
              Search across customers, products, vendors, SKUs, barcodes, and invoice numbers.
            </p>
          ) : (
            <div className="space-y-4 max-h-[55vh] overflow-y-auto">
              {searchResults.customers.length > 0 && (
                <div>
                  <div className="text-xs font-semibold uppercase text-[var(--text-muted)] mb-1.5">
                    Customers
                  </div>
                  <div className="space-y-1">
                    {searchResults.customers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(`/customers?id=${c.id}`);
                        }}
                        className="w-full text-start px-3 py-2 rounded-xl hover:bg-[var(--surface-elevated)] flex items-center justify-between text-sm"
                      >
                        <span className="font-medium">{c.name}</span>
                        <span className="text-xs text-[var(--text-muted)]">{c.phone}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.products.length > 0 && (
                <div>
                  <div className="text-xs font-semibold uppercase text-[var(--text-muted)] mb-1.5">
                    Products
                  </div>
                  <div className="space-y-1">
                    {searchResults.products.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(`/inventory?q=${encodeURIComponent(p.sku)}`);
                        }}
                        className="w-full text-start px-3 py-2 rounded-xl hover:bg-[var(--surface-elevated)] flex items-center justify-between text-sm"
                      >
                        <span className="font-medium">{p.name}</span>
                        <span className="text-xs font-mono-num text-[var(--text-muted)]">{p.sku}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {searchResults.transactions.length > 0 && (
                <div>
                  <div className="text-xs font-semibold uppercase text-[var(--text-muted)] mb-1.5">
                    Transactions & Invoices
                  </div>
                  <div className="space-y-1">
                    {searchResults.transactions.map((tx) => (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(tx.type === 'purchase' ? '/purchases' : '/sales');
                        }}
                        className="w-full text-start px-3 py-2 rounded-xl hover:bg-[var(--surface-elevated)] flex items-center justify-between text-sm"
                      >
                        <div>
                          <span className="font-mono-num text-xs text-[var(--primary)] me-2">
                            {tx.referenceNumber}
                          </span>
                          <span>{tx.customerName || tx.vendorName || tx.notes || tx.type}</span>
                        </div>
                        <span className="font-semibold tabular-nums">
                          {activeBusiness ? formatMoney(tx.total, activeBusiness.currency) : ''}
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

      {/* Mobile Quick Actions Sheet */}
      <Dialog open={quickOpen} onClose={() => setQuickOpen(false)} title="Quick Actions">
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { label: `+ ${t('action.newSale')}`, to: '/sales?new=1' },
            { label: `+ ${t('action.receivePayment')}`, to: '/customers?pay=1' },
            { label: `+ ${t('action.newPurchase')}`, to: '/purchases?new=1' },
            { label: `+ ${t('action.payVendor')}`, to: '/vendors?pay=1' },
            { label: `+ ${t('action.addExpense')}`, to: '/expenses?new=1' },
            { label: `+ ${t('action.addProduct')}`, to: '/inventory?new=1' },
            { label: `+ ${t('action.addCustomer')}`, to: '/customers?new=1' },
          ].map((qa) => (
            <button
              key={qa.label}
              type="button"
              onClick={() => {
                setQuickOpen(false);
                navigate(qa.to);
              }}
              className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--primary)] text-start text-sm font-semibold text-[var(--text)]"
            >
              {qa.label}
            </button>
          ))}
        </div>
      </Dialog>
    </div>
  );
}
