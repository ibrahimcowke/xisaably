import { MessageCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import { Button, FinancialCard, MetricCard, PageHeader } from '../../components/ui/Primitives';
import { getPayablesAging } from '../../lib/accounting/payables';
import { getReceivablesAging } from '../../lib/accounting/receivables';
import { formatMoney } from '../../lib/formatting/money';
import { openWhatsAppMessage } from '../../services/exports/exportService';

export function ReceivablesPayablesPage({ mode }: { mode: 'receivables' | 'payables' }) {
  const { activeBusiness } = useAuth();
  const { t } = useI18n();
  const { customers, vendors, transactions } = useWorkspace();
  const navigate = useNavigate();

  const [sortBy, setSortBy] = useState<'balance' | 'oldest' | 'name'>('balance');
  const currency = activeBusiness?.currency || 'USD';

  const data = useMemo(() => {
    const aging =
      mode === 'receivables'
        ? getReceivablesAging(customers, transactions)
        : getPayablesAging(vendors, transactions);

    const sorted = [...aging.items].sort((a, b) => {
      if (sortBy === 'balance') return b.outstanding - a.outstanding;
      if (sortBy === 'oldest') return b.agingDays - a.agingDays;
      const nameA = 'customer' in a ? a.customer.name : a.vendor.name;
      const nameB = 'customer' in b ? b.customer.name : b.vendor.name;
      return nameA.localeCompare(nameB);
    });

    return { ...aging, sorted };
  }, [mode, customers, vendors, transactions, sortBy]);

  if (!activeBusiness) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={mode === 'receivables' ? t('nav.receivables') : t('nav.payables')}
        subtitle={
          mode === 'receivables'
            ? 'Customer balances & aging analysis'
            : 'Supplier payables & aging analysis'
        }
        actions={
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'balance' | 'oldest' | 'name')}
            className="h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm"
          >
            <option value="balance">Sort: Highest Balance</option>
            <option value="oldest">Sort: Oldest Debt</option>
            <option value="name">Sort: Name</option>
          </select>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <MetricCard
          label="Total"
          value={formatMoney(data.total, currency)}
          tone={mode === 'receivables' ? 'warning' : 'danger'}
        />
        <MetricCard label="0–30 Days" value={formatMoney(data.buckets['0_30'], currency)} />
        <MetricCard label="31–60 Days" value={formatMoney(data.buckets['31_60'], currency)} />
        <MetricCard label="61–90 Days" value={formatMoney(data.buckets['61_90'], currency)} />
        <MetricCard label="90+ Days" value={formatMoney(data.buckets['90_plus'], currency)} />
      </div>

      <FinancialCard>
        {data.sorted.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] py-8 text-center">
            No outstanding balances.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {data.sorted.map((item) => {
              const id = 'customer' in item ? item.customer.id : item.vendor.id;
              const name = 'customer' in item ? item.customer.name : item.vendor.name;
              const phone = 'customer' in item ? item.customer.phone : item.vendor.phone;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    navigate(mode === 'receivables' ? `/customers?id=${id}` : `/vendors?id=${id}`)
                  }
                  className="w-full text-start py-3 flex items-center justify-between gap-3 hover:bg-[var(--surface-elevated)] px-2 -mx-2 rounded-xl"
                >
                  <div>
                    <div className="font-semibold text-sm">{name}</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {phone} • {item.agingDays} days aging
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div
                      className={`font-bold tabular-nums ${
                        mode === 'receivables' ? 'text-[var(--warning)]' : 'text-[var(--danger)]'
                      }`}
                    >
                      {formatMoney(item.outstanding, currency)}
                    </div>
                    {mode === 'receivables' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={(e) => {
                          e.stopPropagation();
                          openWhatsAppMessage(
                            phone,
                            `Assalamu alaikum ${name}, this is a friendly reminder from ${activeBusiness.name}. Your current outstanding balance is ${formatMoney(
                              item.outstanding,
                              currency
                            )}. Thank you!`
                          );
                        }}
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                        Remind
                      </Button>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </FinancialCard>
    </div>
  );
}
