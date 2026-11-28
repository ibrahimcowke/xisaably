import { getPresetDateRange, getPreviousMonthRange } from '../formatting/date';
import { percentChange } from '../formatting/money';
import type { ExpenseCategory, Transaction } from '../../types/domain';

export interface ProfitLossSummary {
  revenue: number;
  returns: number;
  netRevenue: number;
  cogs: number;
  grossProfit: number;
  expenses: number;
  expensesByCategory: Record<ExpenseCategory, number>;
  netProfit: number;
}

export function calculatePeriodProfitLoss(
  transactions: Transaction[],
  from?: string,
  to?: string
): ProfitLossSummary {
  let revenue = 0;
  let returns = 0;
  let cogs = 0;
  let expenses = 0;

  const expensesByCategory: Record<ExpenseCategory, number> = {
    rent: 0,
    transport: 0,
    electricity: 0,
    internet: 0,
    salary: 0,
    fuel: 0,
    packaging: 0,
    maintenance: 0,
    marketing: 0,
    taxes: 0,
    other: 0,
  };

  for (const tx of transactions) {
    if (tx.status === 'cancelled' || tx.status === 'draft') continue;
    if (from && tx.date < from) continue;
    if (to && tx.date > to) continue;

    if (tx.type === 'sale') {
      revenue += tx.total;
      cogs += tx.cogsTotal;
    } else if (tx.type === 'customer_return') {
      returns += tx.total;
      cogs -= tx.cogsTotal;
    } else if (tx.type === 'expense') {
      // Note: owner_withdrawal is NEVER treated as an operating expense
      expenses += tx.total;
      const cat = tx.expenseCategory || 'other';
      expensesByCategory[cat] = (expensesByCategory[cat] || 0) + tx.total;
    } else if (tx.type === 'inventory_adjustment') {
      cogs += tx.total;
    }
  }

  const netRevenue = revenue - returns;
  const grossProfit = netRevenue - cogs;
  const netProfit = grossProfit - expenses;

  return {
    revenue,
    returns,
    netRevenue,
    cogs,
    grossProfit,
    expenses,
    expensesByCategory,
    netProfit,
  };
}

export function calculateGrossProfit(transactions: Transaction[], from?: string, to?: string): number {
  return calculatePeriodProfitLoss(transactions, from, to).grossProfit;
}

export function calculateNetProfit(transactions: Transaction[], from?: string, to?: string): number {
  return calculatePeriodProfitLoss(transactions, from, to).netProfit;
}

export function getProfitAndLossComparison(transactions: Transaction[], referenceDate: Date = new Date()) {
  const currentRange = getPresetDateRange('this_month', referenceDate);
  const previousRange = getPreviousMonthRange(referenceDate);

  const current = calculatePeriodProfitLoss(transactions, currentRange.from, currentRange.to);
  const previous = calculatePeriodProfitLoss(transactions, previousRange.from, previousRange.to);

  return {
    current,
    previous,
    revenueChange: current.netRevenue - previous.netRevenue,
    revenueChangePct: percentChange(current.netRevenue, previous.netRevenue),
    grossProfitChange: current.grossProfit - previous.grossProfit,
    grossProfitChangePct: percentChange(current.grossProfit, previous.grossProfit),
    expensesChange: current.expenses - previous.expenses,
    expensesChangePct: percentChange(current.expenses, previous.expenses),
    netProfitChange: current.netProfit - previous.netProfit,
    netProfitChangePct: percentChange(current.netProfit, previous.netProfit),
  };
}
