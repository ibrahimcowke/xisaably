import type { Account, CurrencyCode, Customer, Product, StockMovement, Transaction, Vendor } from '../../types/domain';
import { formatMoney } from '../formatting/money';
import { getLowStockProducts } from './inventory';
import { calculateCashBalance } from './ledger';
import { calculatePayables } from './payables';
import { getProfitAndLossComparison } from './profit';
import { getReceivablesAging } from './receivables';

export type HealthRating = 'healthy' | 'good' | 'moderate' | 'low' | 'strong' | 'attention';

export interface BusinessHealthReport {
  indicators: {
    cashPosition: HealthRating;
    inventory: HealthRating;
    receivables: HealthRating;
    payables: HealthRating;
    profitability: HealthRating;
  };
  insights: Array<{
    id: string;
    severity: 'positive' | 'warning' | 'info';
    text: string;
  }>;
}

export function calculateBusinessHealth(params: {
  currency: CurrencyCode;
  accounts: Account[];
  customers: Customer[];
  vendors: Vendor[];
  products: Product[];
  movements: StockMovement[];
  transactions: Transaction[];
}): BusinessHealthReport {
  const cash = calculateCashBalance(params.accounts, params.transactions);
  const payables = calculatePayables(params.vendors, params.transactions);
  const aging = getReceivablesAging(params.customers, params.transactions);
  const lowStock = getLowStockProducts(params.products, params.movements);
  const pnl = getProfitAndLossComparison(params.transactions);

  const overdue30Plus =
    aging.buckets['31_60'] + aging.buckets['61_90'] + aging.buckets['90_plus'];

  const cashPosition: HealthRating = cash >= payables ? 'healthy' : cash > 0 ? 'moderate' : 'attention';
  const inventory: HealthRating = lowStock.length === 0 ? 'good' : lowStock.length <= 3 ? 'moderate' : 'attention';
  const receivables: HealthRating = overdue30Plus === 0 ? 'good' : overdue30Plus < aging.total * 0.4 ? 'moderate' : 'attention';
  const payablesRating: HealthRating = payables === 0 || cash > payables * 2 ? 'low' : cash >= payables ? 'moderate' : 'attention';
  const profitability: HealthRating =
    pnl.current.netProfit > 0 && (pnl.current.netRevenue === 0 || pnl.current.netProfit / Math.max(1, pnl.current.netRevenue) >= 0.12)
      ? 'strong'
      : pnl.current.netProfit >= 0
      ? 'good'
      : 'attention';

  const insights: BusinessHealthReport['insights'] = [];

  if (pnl.revenueChangePct !== null && pnl.revenueChangePct !== 0) {
    const dir = pnl.revenueChangePct > 0 ? 'increased' : 'decreased';
    insights.push({
      id: 'sales-trend',
      severity: pnl.revenueChangePct > 0 ? 'positive' : 'warning',
      text: `Sales ${dir} ${Math.abs(pnl.revenueChangePct)}% compared with last month.`,
    });
  }

  if (overdue30Plus > 0) {
    insights.push({
      id: 'overdue-receivables',
      severity: 'warning',
      text: `${formatMoney(overdue30Plus, params.currency)} of customer balances are older than 30 days.`,
    });
  }

  if (lowStock.length > 0) {
    insights.push({
      id: 'low-stock',
      severity: 'warning',
      text: `${lowStock.length} product${lowStock.length === 1 ? '' : 's'} ${lowStock.length === 1 ? 'is' : 'are'} at or below minimum stock.`,
    });
  }

  if (pnl.expensesChangePct !== null && pnl.expensesChangePct > 0) {
    insights.push({
      id: 'expense-trend',
      severity: pnl.expensesChangePct > 15 ? 'warning' : 'info',
      text: `Operating expenses increased ${pnl.expensesChangePct}% this month.`,
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: 'steady',
      severity: 'positive',
      text: 'All core financial and inventory indicators are balanced and up to date.',
    });
  }

  return {
    indicators: {
      cashPosition,
      inventory,
      receivables,
      payables: payablesRating,
      profitability,
    },
    insights,
  };
}
