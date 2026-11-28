import { useMemo, useState } from 'react';
import { CreditCard, FileText, ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import { ReceiptPreview } from '../../components/financial/ReceiptPreview';
import { StatementPreview } from '../../components/financial/StatementPreview';
import {
  Button,
  Dialog,
  FinancialCard,
  MetricCard,
  PageHeader,
  StatusBadge,
} from '../../components/ui/Primitives';
import { getCustomerStatement, getCustomerSummary } from '../../lib/accounting/receivables';
import { formatDisplayDate, getPresetDateRange } from '../../lib/formatting/date';
import { formatMoney } from '../../lib/formatting/money';
import type { Transaction } from '../../types/domain';

export function CustomerPortalPage({
  section,
}: {
  section: 'home' | 'purchases' | 'payments' | 'statement' | 'profile';
}) {
  const { user, activeBusiness, switchRole } = useAuth();
  const { t } = useI18n();
  const { customers, transactions } = useWorkspace();
  const navigate = useNavigate();

  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const customer = useMemo(
    () => customers.find((c) => c.id === user?.linkedCustomerId) || customers[0] || null,
    [customers, user?.linkedCustomerId]
  );

  const summary = useMemo(
    () => (customer ? getCustomerSummary(customer, transactions) : null),
    [customer, transactions]
  );

  const customerTxs = useMemo(
    () =>
      customer
        ? transactions.filter(
            (tx) => tx.customerId === customer.id && tx.status !== 'cancelled' && tx.status !== 'draft'
          )
        : [],
    [customer, transactions]
  );

  const purchases = useMemo(
    () => customerTxs.filter((tx) => tx.type === 'sale'),
    [customerTxs]
  );

  const payments = useMemo(
    () =>
      customerTxs.filter(
        (tx) => tx.type === 'customer_payment' || (tx.type === 'sale' && tx.paidAmount > 0)
      ),
    [customerTxs]
  );

  const monthRange = getPresetDateRange('all');
  const statement = useMemo(
    () =>
      customer
        ? getCustomerStatement(customer, transactions, monthRange.from, monthRange.to)
        : null,
    [customer, transactions, monthRange.from, monthRange.to]
  );

  if (!activeBusiness || !customer || !summary) {
    return (
      <FinancialCard>
        <p className="text-sm text-[var(--text-muted)] py-8 text-center">
          No customer account linked yet.
        </p>
      </FinancialCard>
    );
  }

  const currency = activeBusiness.currency;

  if (section === 'statement' && statement) {
    return (
      <div className="space-y-4">
        <PageHeader title={t('cnav.statement')} subtitle={`Account statement with ${activeBusiness.name}`} />
        <StatementPreview
          title="CUSTOMER STATEMENT"
          entityName={customer.name}
          entitySub={`${customer.code} • ${customer.phone}`}
          business={activeBusiness}
          from={monthRange.from}
          to={monthRange.to}
          openingBalance={statement.openingBalance}
          totalDebitLabel="Total Purchases"
          totalDebit={statement.totalSales}
          totalCreditLabel="Payments"
          totalCredit={statement.totalPayments + statement.totalReturns}
          closingBalance={statement.closingBalance}
          lines={statement.lines}
        />
      </div>
    );
  }

  if (section === 'purchases') {
    return (
      <div className="space-y-4">
        <PageHeader title={t('cnav.purchases')} subtitle="Your purchases & invoices" />
        <FinancialCard>
          <div className="divide-y divide-[var(--border)]">
            {purchases.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedTx(p)}
                className="w-full text-start py-3 flex items-center justify-between gap-3 hover:bg-[var(--surface-elevated)] px-2 -mx-2 rounded-xl"
              >
                <div>
                  <div className="font-semibold text-sm">
                    {p.items?.map((i) => `${i.productName} × ${i.quantity}`).join(', ') || p.referenceNumber}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {formatDisplayDate(p.date)} • {p.referenceNumber}
                  </div>
                </div>
                <div className="text-end">
                  <div className="font-bold tabular-nums">{formatMoney(p.total, currency)}</div>
                  <StatusBadge status={p.status} />
                </div>
              </button>
            ))}
          </div>
        </FinancialCard>
        <Dialog
          open={!!selectedTx}
          onClose={() => setSelectedTx(null)}
          title={selectedTx ? `Receipt ${selectedTx.referenceNumber}` : ''}
          maxWidth="max-w-xl"
        >
          {selectedTx && <ReceiptPreview business={activeBusiness} transaction={selectedTx} />}
        </Dialog>
      </div>
    );
  }

  if (section === 'payments') {
    return (
      <div className="space-y-4">
        <PageHeader title={t('cnav.payments')} subtitle="All payments recorded on your account" />
        <FinancialCard>
          <div className="divide-y divide-[var(--border)]">
            {payments.map((p) => (
              <div key={p.id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <div className="font-semibold">
                    {p.type === 'customer_payment' ? 'Account Payment' : `Paid on ${p.referenceNumber}`}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {formatDisplayDate(p.date)} • {p.accountName}
                  </div>
                </div>
                <div className="font-bold tabular-nums text-[var(--success)]">
                  {formatMoney(p.type === 'customer_payment' ? p.total : p.paidAmount, currency)}
                </div>
              </div>
            ))}
          </div>
        </FinancialCard>
      </div>
    );
  }

  if (section === 'profile') {
    return (
      <div className="space-y-4">
        <PageHeader title={t('cnav.profile')} subtitle="Your customer account details" />
        <FinancialCard>
          <div className="space-y-3 text-sm">
            <div>
              <span className="text-xs text-[var(--text-muted)] block">Name</span>
              <span className="font-semibold">{customer.name}</span>
            </div>
            <div>
              <span className="text-xs text-[var(--text-muted)] block">Customer ID</span>
              <span className="font-mono-num">{customer.code}</span>
            </div>
            <div>
              <span className="text-xs text-[var(--text-muted)] block">Phone</span>
              <span>{customer.phone}</span>
            </div>
            <div>
              <span className="text-xs text-[var(--text-muted)] block">Seller Business</span>
              <span>{activeBusiness.name}</span>
            </div>
            <div className="pt-3">
              <Button variant="secondary" onClick={() => void switchRole('owner')}>
                Switch to Seller View
              </Button>
            </div>
          </div>
        </FinancialCard>
      </div>
    );
  }

  // Customer Home
  return (
    <div className="space-y-5">
      <div className="rounded-3xl bg-[var(--primary)] text-white p-6 shadow-sm">
        <div className="text-xs uppercase tracking-widest opacity-80">{customer.name}</div>
        <div className="text-sm opacity-90 mt-1">{t('metric.outstandingBalance')}</div>
        <div className="text-3xl sm:text-4xl font-bold tabular-nums mt-1">
          {formatMoney(summary.outstanding, currency)}
        </div>
        <div className="flex flex-wrap gap-2 mt-5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/portal/statement')}
            className="!bg-white !text-emerald-950 !border-0"
          >
            <FileText className="w-3.5 h-3.5" />
            {t('action.viewStatement')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/portal/purchases')}
            className="!bg-white/15 !text-white !border-white/25"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {t('action.viewPurchases')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/portal/payments')}
            className="!bg-white/15 !text-white !border-white/25"
          >
            <CreditCard className="w-3.5 h-3.5" />
            {t('action.viewPayments')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <MetricCard
          label={t('metric.totalPurchases')}
          value={formatMoney(summary.totalPurchases, currency)}
        />
        <MetricCard
          label={t('metric.totalPaid')}
          value={formatMoney(summary.totalPaid, currency)}
          tone="success"
        />
        <MetricCard
          label={t('metric.outstanding')}
          value={formatMoney(summary.outstanding, currency)}
          tone={summary.outstanding > 0 ? 'warning' : 'neutral'}
        />
      </div>

      <FinancialCard title="Recent Activity">
        <div className="divide-y divide-[var(--border)]">
          {purchases.slice(0, 6).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedTx(p)}
              className="w-full text-start py-3 flex items-center justify-between gap-3 hover:bg-[var(--surface-elevated)] px-2 -mx-2 rounded-xl"
            >
              <div>
                <div className="font-medium text-sm">
                  {p.items?.map((i) => `${i.productName} × ${i.quantity}`).join(', ') || p.referenceNumber}
                </div>
                <div className="text-xs text-[var(--text-muted)]">{formatDisplayDate(p.date)}</div>
              </div>
              <div className="text-end">
                <div className="font-bold tabular-nums">{formatMoney(p.total, currency)}</div>
                <StatusBadge status={p.status} />
              </div>
            </button>
          ))}
        </div>
      </FinancialCard>

      <Dialog
        open={!!selectedTx}
        onClose={() => setSelectedTx(null)}
        title={selectedTx ? `Receipt ${selectedTx.referenceNumber}` : ''}
        maxWidth="max-w-xl"
      >
        {selectedTx && <ReceiptPreview business={activeBusiness} transaction={selectedTx} />}
      </Dialog>
    </div>
  );
}
