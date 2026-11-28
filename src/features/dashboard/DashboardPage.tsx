import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  FileCheck2,
  Landmark,
  Package,
  Plus,
  Receipt,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import { TrendChart } from '../../components/charts/TrendChart';
import { ReceiptPreview } from '../../components/financial/ReceiptPreview';
import { TransactionTimeline } from '../../components/financial/TransactionTimeline';
import {
  Button,
  Dialog,
  FinancialCard,
  LoadingState,
  MetricCard,
  StatusBadge,
} from '../../components/ui/Primitives';
import { calculateCashFlow } from '../../lib/accounting/cashflow';
import { calculateBusinessHealth } from '../../lib/accounting/health';
import { calculateInventoryValue, getLowStockProducts } from '../../lib/accounting/inventory';
import { calculateCashBalance } from '../../lib/accounting/ledger';
import { calculatePayables, getVendorSummary } from '../../lib/accounting/payables';
import { calculatePeriodProfitLoss } from '../../lib/accounting/profit';
import { calculateReceivables, getCustomerSummary } from '../../lib/accounting/receivables';
import { formatDisplayDate, getGreetingKey, getPresetDateRange, toISODate } from '../../lib/formatting/date';
import { formatMoney } from '../../lib/formatting/money';
import { cancelTransaction, createCustomerReturn } from '../../services/database/engine';
import type { Transaction } from '../../types/domain';

export function DashboardPage() {
  const { activeBusiness, user } = useAuth();
  const { t } = useI18n();
  const {
    accounts,
    products,
    stockMovements,
    customers,
    vendors,
    transactions,
    checks,
    loading,
    refresh,
  } = useWorkspace();
  const navigate = useNavigate();
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const today = toISODate();
  const monthRange = getPresetDateRange('this_month');
  const currency = activeBusiness?.currency || 'USD';

  const metrics = useMemo(() => {
    const cash = calculateCashBalance(accounts, transactions);
    const receivables = calculateReceivables(customers, transactions);
    const payables = calculatePayables(vendors, transactions);
    const inventory = calculateInventoryValue(products, stockMovements);

    const todayPnl = calculatePeriodProfitLoss(transactions, today, today);
    const monthPnl = calculatePeriodProfitLoss(transactions, monthRange.from, monthRange.to);
    const cashFlow = calculateCashFlow(accounts, transactions, monthRange.from, monthRange.to);
    const lowStock = getLowStockProducts(products, stockMovements);

    const owingCustomers = customers
      .map((c) => getCustomerSummary(c, transactions))
      .filter((s) => s.outstanding > 0)
      .sort((a, b) => b.outstanding - a.outstanding)
      .slice(0, 4);

    const payableVendors = vendors
      .map((v) => getVendorSummary(v, transactions))
      .filter((s) => s.outstanding > 0)
      .sort((a, b) => b.outstanding - a.outstanding)
      .slice(0, 4);

    const health = calculateBusinessHealth({
      currency,
      accounts,
      customers,
      vendors,
      products,
      movements: stockMovements,
      transactions,
    });

    const chartData = Array.from({ length: 7 }).map((_, idx) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - idx));
      const iso = toISODate(d);
      const dayPnl = calculatePeriodProfitLoss(transactions, iso, iso);
      return {
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        primary: dayPnl.netRevenue,
        secondary: Math.max(0, dayPnl.grossProfit),
      };
    });

    const weekSales = chartData.reduce((s, d) => s + d.primary, 0);
    const weekProfit = chartData.reduce((s, d) => s + (d.secondary || 0), 0);
    const pendingChecks = checks.filter((c) => c.status === 'pending').length;

    return {
      cash,
      receivables,
      payables,
      inventory,
      todayPnl,
      monthPnl,
      cashFlow,
      lowStock,
      owingCustomers,
      payableVendors,
      health,
      chartData,
      weekSales,
      weekProfit,
      pendingChecks,
    };
  }, [
    accounts,
    customers,
    vendors,
    products,
    stockMovements,
    transactions,
    checks,
    today,
    monthRange.from,
    monthRange.to,
    currency,
  ]);

  if (loading || !activeBusiness) {
    return <LoadingState rows={6} />;
  }

  const todayMargin =
    metrics.todayPnl.netRevenue > 0
      ? Math.round((metrics.todayPnl.grossProfit / metrics.todayPnl.netRevenue) * 100)
      : null;

  return (
    <div className="space-y-6">
      {/* Executive Hero Header */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
              <span className="w-2 h-2 rounded-full bg-[var(--primary)]" />
              {activeBusiness.name} • {activeBusiness.currency}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)]">
              {t(getGreetingKey())}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {formatDisplayDate(today)} — Live overview of your money, stock, customers, and profit
            </p>
          </div>

          <div className="hidden lg:flex flex-wrap items-center gap-2">
            <Button onClick={() => navigate('/sales?new=1')}>
              <Plus className="w-4 h-4" />
              {t('action.newSale')}
            </Button>
            <Button variant="secondary" onClick={() => navigate('/customers?pay=1')}>
              <ArrowDownLeft className="w-4 h-4 text-[var(--success)]" />
              {t('action.receivePayment')}
            </Button>
            <Button variant="secondary" onClick={() => navigate('/purchases?new=1')}>
              {t('action.newPurchase')}
            </Button>
            <Button variant="secondary" onClick={() => navigate('/expenses?new=1')}>
              {t('action.addExpense')}
            </Button>
            <Button variant="secondary" onClick={() => navigate('/checks')}>
              <FileCheck2 className="w-4 h-4 text-[var(--primary)]" />
              Checks{metrics.pendingChecks > 0 ? ` (${metrics.pendingChecks})` : ''}
            </Button>
          </div>
        </div>
      </section>

      {/* Primary Financial Position (Responsive 2x2 on mobile/tablet, 4-col on desktop) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        <MetricCard
          label={t('metric.cash')}
          value={formatMoney(metrics.cash, currency)}
          subvalue={`${accounts.length} account(s) available`}
          tone="primary"
          icon={<Wallet className="w-4 h-4" />}
          onClick={() => navigate('/cashbook')}
        />
        <MetricCard
          label={t('metric.receivables')}
          value={formatMoney(metrics.receivables, currency)}
          subvalue="Money customers owe you"
          tone={metrics.receivables > 0 ? 'warning' : 'neutral'}
          icon={<Users className="w-4 h-4" />}
          onClick={() => navigate('/receivables')}
        />
        <MetricCard
          label={t('metric.payables')}
          value={formatMoney(metrics.payables, currency)}
          subvalue="Money you owe suppliers"
          tone={metrics.payables > 0 ? 'danger' : 'neutral'}
          icon={<ArrowUpRight className="w-4 h-4" />}
          onClick={() => navigate('/payables')}
        />
        <MetricCard
          label={t('metric.inventory')}
          value={formatMoney(metrics.inventory, currency)}
          subvalue={`${products.length} active SKUs at cost`}
          icon={<Package className="w-4 h-4" />}
          onClick={() => navigate('/inventory')}
        />
      </div>

      {/* Today's Pulse + Month Net Profit */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        <MetricCard
          label={t('metric.todaySales')}
          value={formatMoney(metrics.todayPnl.netRevenue, currency)}
          subvalue="Cash & credit sales today"
          icon={<Receipt className="w-4 h-4" />}
          onClick={() => navigate('/sales')}
        />
        <MetricCard
          label={t('metric.todayExpenses')}
          value={formatMoney(metrics.todayPnl.expenses, currency)}
          subvalue="Operating costs today"
          icon={<Landmark className="w-4 h-4" />}
          onClick={() => navigate('/expenses')}
        />
        <MetricCard
          label={t('metric.todayGrossProfit')}
          value={formatMoney(metrics.todayPnl.grossProfit, currency)}
          subvalue={
            todayMargin !== null ? `Margin: ${todayMargin}% after product cost` : 'Sales minus product cost'
          }
          tone={metrics.todayPnl.grossProfit >= 0 ? 'success' : 'danger'}
          icon={<TrendingUp className="w-4 h-4" />}
          onClick={() => navigate('/reports')}
        />
        <MetricCard
          label="This Month Net Profit"
          value={formatMoney(metrics.monthPnl.netProfit, currency)}
          subvalue={`Net Cash Flow: ${formatMoney(metrics.cashFlow.netCashFlow, currency, { showSign: true })}`}
          tone={metrics.monthPnl.netProfit >= 0 ? 'success' : 'danger'}
          icon={<Sparkles className="w-4 h-4" />}
          onClick={() => navigate('/reports')}
        />
      </div>

      {/* Main Analytical Bento Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left 8 Columns: Trend Chart + Unified Timeline */}
        <div className="xl:col-span-8 space-y-5">
          <FinancialCard
            title={t('section.salesChart')}
            subtitle="Last 7 days revenue & gross profit"
            action={
              <div className="flex items-center gap-4 text-xs">
                <div>
                  <span className="text-[var(--text-muted)] block">7D Sales</span>
                  <span className="font-bold tabular-nums text-[var(--text)]">
                    {formatMoney(metrics.weekSales, currency)}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)] block">7D Profit</span>
                  <span className="font-bold tabular-nums text-[var(--success)]">
                    {formatMoney(metrics.weekProfit, currency)}
                  </span>
                </div>
              </div>
            }
          >
            <TrendChart data={metrics.chartData} currency={currency} />
          </FinancialCard>

          <FinancialCard
            title={t('section.recentTransactions')}
            subtitle="Every sale, payment, purchase, expense & transfer from one engine"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/cashbook')}>
                View Cashbook <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            }
          >
            <TransactionTimeline
              transactions={transactions.slice(0, 8)}
              currency={currency}
              onSelect={(tx) => setSelectedTx(tx)}
            />
          </FinancialCard>
        </div>

        {/* Right 4 Columns: Business Health + Actionable Alerts */}
        <div className="xl:col-span-4 space-y-5">
          <FinancialCard title={t('section.businessHealth')} subtitle="Live financial & stock signals">
            <div className="space-y-2.5 mb-4">
              {[
                { label: 'Cash Position', status: metrics.health.indicators.cashPosition },
                { label: 'Inventory', status: metrics.health.indicators.inventory },
                { label: 'Receivables', status: metrics.health.indicators.receivables },
                { label: 'Payables', status: metrics.health.indicators.payables },
                { label: 'Profitability', status: metrics.health.indicators.profitability },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between text-sm">
                  <span className="text-[var(--text-secondary)]">{row.label}</span>
                  <StatusBadge status={row.status} />
                </div>
              ))}
            </div>
            <div className="border-t border-[var(--border)] pt-3 space-y-2">
              {metrics.health.insights.map((ins) => (
                <div
                  key={ins.id}
                  className="text-xs leading-relaxed text-[var(--text-secondary)] flex items-start gap-2"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                      ins.severity === 'positive'
                        ? 'bg-[var(--success)]'
                        : ins.severity === 'warning'
                        ? 'bg-[var(--warning)]'
                        : 'bg-[var(--primary)]'
                    }`}
                  />
                  <span>{ins.text}</span>
                </div>
              ))}
            </div>
          </FinancialCard>

          {/* Low Stock Alerts */}
          <FinancialCard
            title={t('section.lowStock')}
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/inventory')}>
                Inventory
              </Button>
            }
          >
            {metrics.lowStock.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">All products are above minimum stock.</p>
            ) : (
              <div className="space-y-2.5">
                {metrics.lowStock.slice(0, 4).map((v) => (
                  <div key={v.product.id} className="flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium truncate flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-[var(--warning)] shrink-0" />
                        {v.product.name}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        Current: {v.currentStock} • Min: {v.product.minStock}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => navigate(`/purchases?new=1&productId=${v.product.id}`)}
                    >
                      Restock
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </FinancialCard>

          {/* Customers Owing */}
          <FinancialCard
            title={t('section.customersOwing')}
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/receivables')}>
                All
              </Button>
            }
          >
            {metrics.owingCustomers.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No outstanding customer balances.</p>
            ) : (
              <div className="space-y-2">
                {metrics.owingCustomers.map((c) => (
                  <button
                    key={c.customer.id}
                    type="button"
                    onClick={() => navigate(`/customers?id=${c.customer.id}`)}
                    className="w-full flex items-center justify-between text-sm py-1.5 px-2 -mx-2 rounded-xl hover:bg-[var(--surface-elevated)]"
                  >
                    <span className="truncate font-medium">{c.customer.name}</span>
                    <span className="font-semibold tabular-nums text-[var(--warning)]">
                      {formatMoney(c.outstanding, currency)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </FinancialCard>

          {/* Vendors to Pay */}
          <FinancialCard
            title={t('section.vendorsToPay')}
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/payables')}>
                All
              </Button>
            }
          >
            {metrics.payableVendors.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No outstanding vendor payables.</p>
            ) : (
              <div className="space-y-2">
                {metrics.payableVendors.map((v) => (
                  <button
                    key={v.vendor.id}
                    type="button"
                    onClick={() => navigate(`/vendors?id=${v.vendor.id}`)}
                    className="w-full flex items-center justify-between text-sm py-1.5 px-2 -mx-2 rounded-xl hover:bg-[var(--surface-elevated)]"
                  >
                    <span className="truncate font-medium">{v.vendor.name}</span>
                    <span className="font-semibold tabular-nums text-[var(--danger)]">
                      {formatMoney(v.outstanding, currency)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </FinancialCard>
        </div>
      </div>

      {/* Pretty Receipt / Invoice Preview Dialog */}
      <Dialog
        open={!!selectedTx}
        onClose={() => setSelectedTx(null)}
        title={selectedTx ? `Transaction ${selectedTx.referenceNumber}` : ''}
        maxWidth="max-w-2xl"
      >
        {selectedTx && (
          <ReceiptPreview
            business={activeBusiness}
            transaction={selectedTx}
            customerPhone={
              selectedTx.customerId
                ? customers.find((c) => c.id === selectedTx.customerId)?.phone
                : undefined
            }
            customerAddress={
              selectedTx.customerId
                ? customers.find((c) => c.id === selectedTx.customerId)?.address
                : undefined
            }
            canManage={user?.role === 'owner'}
            onReturn={async (tx) => {
              if (!user) return;
              const created = await createCustomerReturn({
                businessId: activeBusiness.id,
                date: today,
                originalSale: tx,
                refundCash: tx.paidAmount > 0 && tx.remainingAmount === 0,
                user: { id: user.id, name: user.name },
              });
              setSelectedTx(created);
              await refresh();
            }}
            onCancel={async (tx) => {
              if (!user) return;
              await cancelTransaction(tx, { id: user.id, name: user.name });
              setSelectedTx(null);
              await refresh();
            }}
          />
        )}
      </Dialog>
    </div>
  );
}
