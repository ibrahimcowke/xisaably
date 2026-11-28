import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  CreditCard,
  Download,
  FileCheck2,
  Landmark,
  Plus,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { useTheme } from '../../app/providers/ThemeProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import { Button, Dialog, FinancialCard, PageHeader } from '../../components/ui/Primitives';
import { getFinancialPosition } from '../../lib/accounting/balance-sheet';
import { calculatePeriodProfitLoss } from '../../lib/accounting/profit';
import { formatDisplayDate, formatTime, getPresetDateRange } from '../../lib/formatting/date';
import { formatMoney } from '../../lib/formatting/money';
import { exportBusinessBackup, restoreBusinessBackup } from '../../services/database/backup';
import { downloadFile } from '../../services/exports/exportService';
import type { CurrencyCode, LanguageCode, ThemeMode } from '../../types/domain';

export function MorePage() {
  const { t } = useI18n();
  const { activeBusiness, switchRole } = useAuth();
  const { accounts, customers, vendors, products, stockMovements, transactions, auditLogs, checks } =
    useWorkspace();

  const currency = activeBusiness?.currency || 'USD';
  const monthRange = getPresetDateRange('this_month');

  const stats = useMemo(() => {
    const position = getFinancialPosition({
      accounts,
      customers,
      vendors,
      products,
      movements: stockMovements,
      transactions,
    });
    const monthPnl = calculatePeriodProfitLoss(transactions, monthRange.from, monthRange.to);
    const purchasesTotal = transactions
      .filter((tx) => tx.type === 'purchase' && tx.status !== 'cancelled')
      .reduce((s, tx) => s + tx.total, 0);

    return { position, monthPnl, purchasesTotal };
  }, [accounts, customers, vendors, products, stockMovements, transactions, monthRange.from, monthRange.to]);

  const sections = [
    {
      title: 'Money & Banking',
      items: [
        {
          to: '/cashbook',
          label: t('nav.cashbook'),
          icon: BookOpen,
          metric: formatMoney(stats.position.cashAndBank, currency),
          sub: 'Live cash & bank ledger',
        },
        {
          to: '/accounts',
          label: t('nav.accounts'),
          icon: Wallet,
          metric: `${accounts.length} Accounts`,
          sub: 'Cash, Bank, EVC Plus & transfers',
        },
        {
          to: '/checks',
          label: 'Checks & Deposits',
          icon: FileCheck2,
          metric: `${checks.filter((c) => c.status === 'pending').length} Pending`,
          sub: 'Issued/received checks & deposits',
        },
        {
          to: '/expenses',
          label: t('nav.expenses'),
          icon: CreditCard,
          metric: formatMoney(stats.monthPnl.expenses, currency),
          sub: 'Operating expenses this month',
        },
        {
          to: '/capital',
          label: t('nav.capital'),
          icon: Landmark,
          metric: formatMoney(stats.position.capital.currentCapital, currency),
          sub: 'Owner equity & withdrawals',
        },
      ],
    },
    {
      title: 'Purchasing & Payables',
      items: [
        {
          to: '/purchases',
          label: t('nav.purchases'),
          icon: ShoppingBag,
          metric: formatMoney(stats.purchasesTotal, currency),
          sub: 'Stock intake & cost updates',
        },
        {
          to: '/vendors',
          label: t('nav.vendors'),
          icon: Truck,
          metric: `${vendors.length} Vendors`,
          sub: 'Supplier profiles & statements',
        },
        {
          to: '/payables',
          label: t('nav.payables'),
          icon: Truck,
          metric: formatMoney(stats.position.payables, currency),
          sub: 'Outstanding vendor payables',
        },
        {
          to: '/receivables',
          label: t('nav.receivables'),
          icon: Users,
          metric: formatMoney(stats.position.receivables, currency),
          sub: 'Customer credit & aging',
        },
      ],
    },
    {
      title: 'Accounting, Reports & System',
      items: [
        {
          to: '/reports',
          label: t('nav.reports'),
          icon: BarChart3,
          metric: formatMoney(stats.monthPnl.netProfit, currency),
          sub: 'P&L, Cash Flow, Balance Sheet & Ledger',
        },
        {
          to: '/audit',
          label: t('nav.audit'),
          icon: ShieldCheck,
          metric: `${auditLogs.length} Events`,
          sub: 'Immutable financial audit trail',
        },
        {
          to: '/settings',
          label: t('nav.settings'),
          icon: Settings,
          metric: activeBusiness?.currency || 'USD',
          sub: 'Multi-business, backup & language',
        },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.more')}
        subtitle="Connected accounting, banking, purchasing, and business intelligence"
        actions={
          <Button variant="secondary" size="sm" onClick={() => void switchRole('customer')}>
            Preview Customer Portal
          </Button>
        }
      />

      {/* Live Accounting Equation Banner */}
      <div className="rounded-2xl border border-[var(--primary)]/25 bg-[var(--primary-soft)]/50 p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
              Live Accounting Equation
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              Every sale, purchase, payment, and expense balances automatically
            </div>
          </div>
          <Link
            to="/reports"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline"
          >
            Open General Ledger <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-3">
            <div className="text-xs text-[var(--text-muted)]">Total Assets (Cash + AR + Stock)</div>
            <div className="text-lg font-bold tabular-nums text-[var(--text)] mt-0.5">
              {formatMoney(stats.position.totalAssets, currency)}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-3">
            <div className="text-xs text-[var(--text-muted)]">Total Liabilities (Payables)</div>
            <div className="text-lg font-bold tabular-nums text-[var(--danger)] mt-0.5">
              {formatMoney(stats.position.totalLiabilities, currency)}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-3">
            <div className="text-xs text-[var(--text-muted)]">Total Equity (Capital + Profit)</div>
            <div className="text-lg font-bold tabular-nums text-[var(--primary)] mt-0.5">
              {formatMoney(stats.position.totalEquity, currency)}
            </div>
          </div>
        </div>
      </div>

      {sections.map((section) => (
        <div key={section.title} className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] px-1">
            {section.title}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group p-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)] hover:shadow-xs transition-all flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-10 h-10 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-sm font-bold tabular-nums text-[var(--text)]">
                      {item.metric}
                    </span>
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-[var(--text)] group-hover:text-[var(--primary)] flex items-center justify-between">
                      <span>{item.label}</span>
                      <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                    <div className="text-xs text-[var(--text-muted)] mt-0.5">{item.sub}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function AuditLogPage() {
  const { t } = useI18n();
  const { auditLogs } = useWorkspace();

  return (
    <div className="space-y-5">
      <PageHeader title={t('nav.audit')} subtitle="Immutable audit trail of financial & inventory actions" />
      <FinancialCard>
        {auditLogs.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] py-8 text-center">No audit entries yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-3 flex items-start justify-between gap-3 text-sm">
                <div>
                  <div className="font-semibold">
                    {log.action}{' '}
                    {log.referenceNumber && (
                      <span className="font-mono-num text-xs text-[var(--primary)]">
                        ({log.referenceNumber})
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                    By {log.userName} • {formatDisplayDate(log.createdAt)} {formatTime(log.createdAt)}
                  </div>
                  {(log.previousValue || log.newValue) && (
                    <div className="text-xs text-[var(--text-muted)] mt-1">
                      {log.previousValue ? `Prev: ${log.previousValue} → ` : ''}
                      {log.newValue ? `New: ${log.newValue}` : ''}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </FinancialCard>
    </div>
  );
}

export function SettingsPage() {
  const { activeBusiness, businesses, createBusiness, switchBusiness, updateBusiness, switchRole } =
    useAuth();
  const { t, language, setLanguage } = useI18n();
  const { mode, setMode } = useTheme();
  const { pendingSyncCount, isOnline, syncNow, refresh } = useWorkspace();

  const [newBizOpen, setNewBizOpen] = useState(false);
  const [bizName, setBizName] = useState('');
  const [bizType, setBizType] = useState('Retail');
  const [bizPhone, setBizPhone] = useState('');
  const [bizAddr, setBizAddr] = useState('');
  const [bizCurrency, setBizCurrency] = useState<CurrencyCode>('USD');
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  if (!activeBusiness) return null;

  const handleExportBackup = async () => {
    const payload = await exportBusinessBackup(activeBusiness.id);
    downloadFile(
      `Hisaably_Backup_${activeBusiness.name.replace(/\s+/g, '_')}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    setBackupMsg('Backup exported successfully.');
    await refresh();
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await restoreBusinessBackup(text);
      setBackupMsg(`Restored ${res.restoredCount} records successfully.`);
      await refresh();
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : 'Restore failed.');
    }
  };

  const handleCreateBiz = async (e: React.FormEvent) => {
    e.preventDefault();
    await createBusiness({
      name: bizName,
      businessType: bizType,
      phone: bizPhone,
      address: bizAddr,
      currency: bizCurrency,
    });
    setNewBizOpen(false);
    setBizName('');
    setBizPhone('');
    setBizAddr('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.settings')}
        subtitle="Business workspace, currency, localization, multi-business & backup"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <FinancialCard title="Active Business Profile">
          <div className="space-y-3 text-sm">
            <div>
              <span className="text-xs text-[var(--text-muted)] block">Business Name</span>
              <span className="font-semibold">{activeBusiness.name}</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-xs text-[var(--text-muted)] block">Currency</span>
                <select
                  value={activeBusiness.currency}
                  onChange={(e) => void updateBusiness({ currency: e.target.value as CurrencyCode })}
                  className="mt-1 h-9 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm w-full"
                >
                  <option value="USD">USD ($)</option>
                  <option value="SOS">SOS (Sh)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="AED">AED</option>
                  <option value="SAR">SAR</option>
                </select>
              </div>
              <div>
                <span className="text-xs text-[var(--text-muted)] block">Language</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                  className="mt-1 h-9 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm w-full"
                >
                  <option value="en">English (LTR)</option>
                  <option value="so">Somali (LTR)</option>
                  <option value="ar">Arabic (RTL)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-xs text-[var(--text-muted)] block">Secondary Currency</span>
                <select
                  value={activeBusiness.secondaryCurrency || ''}
                  onChange={(e) =>
                    void updateBusiness({
                      secondaryCurrency: (e.target.value || undefined) as CurrencyCode | undefined,
                    })
                  }
                  className="mt-1 h-9 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm w-full"
                >
                  <option value="">None</option>
                  <option value="SOS">SOS (Sh)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="AED">AED</option>
                  <option value="SAR">SAR</option>
                </select>
              </div>
              <div>
                <span className="text-xs text-[var(--text-muted)] block">
                  FX Rate (1 {activeBusiness.currency} =)
                </span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="27000"
                  value={activeBusiness.exchangeRate ?? ''}
                  onChange={(e) =>
                    void updateBusiness({
                      exchangeRate: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  className="mt-1 h-9 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm w-full"
                />
              </div>
            </div>
            <div>
              <span className="text-xs text-[var(--text-muted)] block">Appearance</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as ThemeMode)}
                className="mt-1 h-9 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm w-full"
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System</option>
              </select>
            </div>
          </div>
        </FinancialCard>

        <FinancialCard
          title="Multi-Business Workspaces"
          action={
            <Button size="sm" onClick={() => setNewBizOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              New Business
            </Button>
          }
        >
          <div className="space-y-2">
            {businesses.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => void switchBusiness(b.id)}
                className={`w-full text-start p-3 rounded-xl border flex items-center justify-between ${
                  b.id === activeBusiness.id
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
                    : 'border-[var(--border)] hover:bg-[var(--surface-elevated)]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-[var(--primary)]" />
                  <div>
                    <div className="font-semibold text-sm">{b.name}</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {b.businessType} • {b.currency}
                    </div>
                  </div>
                </div>
                {b.id === activeBusiness.id && (
                  <span className="text-xs font-semibold text-[var(--primary)]">Active</span>
                )}
              </button>
            ))}
          </div>
        </FinancialCard>

        <FinancialCard title="Backup & Offline Sync">
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Connection Status</span>
              <span className="font-semibold">{isOnline ? 'Online' : 'Offline'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Pending Sync Queue</span>
              <span className="font-semibold">{pendingSyncCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Last Backup</span>
              <span className="font-semibold">
                {activeBusiness.lastBackupAt
                  ? formatDisplayDate(activeBusiness.lastBackupAt)
                  : 'Never'}
              </span>
            </div>

            {backupMsg && (
              <div className="p-2.5 rounded-xl bg-[var(--primary-soft)] text-xs text-[var(--primary)]">
                {backupMsg}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              <Button size="sm" variant="secondary" onClick={() => void syncNow()}>
                Sync Now
              </Button>
              <Button size="sm" onClick={() => void handleExportBackup()}>
                <Download className="w-3.5 h-3.5" />
                Export Backup
              </Button>
              <label className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[var(--border)] text-xs font-medium cursor-pointer hover:bg-[var(--surface-elevated)]">
                <Upload className="w-3.5 h-3.5" />
                Restore JSON
                <input type="file" accept=".json" className="hidden" onChange={handleRestoreBackup} />
              </label>
            </div>
          </div>
        </FinancialCard>

        <FinancialCard title="View Mode & Role">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void switchRole('owner')}>
              Owner View
            </Button>
            <Button variant="secondary" onClick={() => void switchRole('staff')}>
              Staff / Cashier View
            </Button>
            <Button variant="secondary" onClick={() => void switchRole('customer')}>
              Customer Portal View
            </Button>
          </div>
        </FinancialCard>
      </div>

      <Dialog open={newBizOpen} onClose={() => setNewBizOpen(false)} title="Create New Business">
        <form onSubmit={handleCreateBiz} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Business Name
            </label>
            <input
              required
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Type</label>
              <input
                required
                value={bizType}
                onChange={(e) => setBizType(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Currency
              </label>
              <select
                value={bizCurrency}
                onChange={(e) => setBizCurrency(e.target.value as CurrencyCode)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              >
                <option value="USD">USD</option>
                <option value="SOS">SOS</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="AED">AED</option>
                <option value="SAR">SAR</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Phone</label>
              <input
                required
                value={bizPhone}
                onChange={(e) => setBizPhone(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Address
              </label>
              <input
                required
                value={bizAddr}
                onChange={(e) => setBizAddr(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNewBizOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit">Create Business</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
