import { daysBetween, getAgingBucket, type AgingBucket } from '../formatting/date';
import type { Customer, Transaction } from '../../types/domain';

export interface CustomerSummary {
  customer: Customer;
  totalPurchases: number;
  totalPaid: number;
  totalReturns: number;
  outstanding: number;
  oldestUnpaidDate?: string;
  agingDays: number;
  agingBucket: AgingBucket;
}

export interface StatementLine {
  transactionId: string;
  date: string;
  referenceNumber: string;
  description: string;
  debit: number; // increases what customer owes
  credit: number; // decreases what customer owes
  balance: number;
}

export function calculateCustomerBalance(customerId: string, transactions: Transaction[]): number {
  let balance = 0;
  for (const tx of transactions) {
    if (tx.customerId !== customerId || tx.status === 'cancelled' || tx.status === 'draft') continue;
    if (tx.type === 'sale') {
      balance += tx.remainingAmount;
    } else if (tx.type === 'customer_payment') {
      balance -= tx.total;
    } else if (tx.type === 'customer_return') {
      balance -= tx.remainingAmount;
    }
  }
  return balance;
}

export function calculateReceivables(customers: Customer[], transactions: Transaction[]): number {
  let total = 0;
  for (const c of customers) {
    const bal = calculateCustomerBalance(c.id, transactions);
    if (bal > 0) total += bal;
  }
  return total;
}

export function getCustomerSummary(customer: Customer, transactions: Transaction[]): CustomerSummary {
  let totalPurchases = 0;
  let totalPaidOnSales = 0;
  let standalonePayments = 0;
  let totalReturns = 0;
  let oldestUnpaidDate: string | undefined;

  const customerTxs = transactions
    .filter((t) => t.customerId === customer.id && t.status !== 'cancelled' && t.status !== 'draft')
    .sort((a, b) => a.date.localeCompare(b.date));

  for (const tx of customerTxs) {
    if (tx.type === 'sale') {
      totalPurchases += tx.total;
      totalPaidOnSales += tx.paidAmount;
      if (tx.remainingAmount > 0 && !oldestUnpaidDate) {
        oldestUnpaidDate = tx.date;
      }
    } else if (tx.type === 'customer_payment') {
      standalonePayments += tx.total;
    } else if (tx.type === 'customer_return') {
      totalReturns += tx.total;
    }
  }

  const outstanding = calculateCustomerBalance(customer.id, transactions);
  const agingDays = outstanding > 0 && oldestUnpaidDate ? daysBetween(oldestUnpaidDate) : 0;

  return {
    customer,
    totalPurchases,
    totalPaid: totalPaidOnSales + standalonePayments,
    totalReturns,
    outstanding,
    oldestUnpaidDate,
    agingDays,
    agingBucket: getAgingBucket(agingDays),
  };
}

export function getReceivablesAging(customers: Customer[], transactions: Transaction[]) {
  const summaries = customers
    .map((c) => getCustomerSummary(c, transactions))
    .filter((s) => s.outstanding > 0);

  const buckets: Record<AgingBucket, number> = {
    '0_30': 0,
    '31_60': 0,
    '61_90': 0,
    '90_plus': 0,
  };

  for (const s of summaries) {
    buckets[s.agingBucket] += s.outstanding;
  }

  return {
    total: summaries.reduce((acc, s) => acc + s.outstanding, 0),
    buckets,
    items: summaries,
  };
}

export function getCustomerStatement(
  customer: Customer,
  transactions: Transaction[],
  from?: string,
  to?: string
): {
  openingBalance: number;
  totalSales: number;
  totalPayments: number;
  totalReturns: number;
  closingBalance: number;
  lines: StatementLine[];
} {
  const sorted = transactions
    .filter((t) => t.customerId === customer.id && t.status !== 'cancelled' && t.status !== 'draft')
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

  let running = 0;
  let openingBalance = 0;
  let totalSales = 0;
  let totalPayments = 0;
  let totalReturns = 0;
  const lines: StatementLine[] = [];

  for (const tx of sorted) {
    let debit = 0;
    let credit = 0;
    let desc = '';

    if (tx.type === 'sale') {
      debit = tx.total;
      credit = tx.paidAmount;
      const itemSummary = tx.items?.map((i) => `${i.productName} × ${i.quantity}`).join(', ') || 'Sale';
      desc = tx.paidAmount > 0 ? `${itemSummary} (Paid ${tx.referenceNumber})` : itemSummary;
    } else if (tx.type === 'customer_payment') {
      credit = tx.total;
      desc = `Payment received (${tx.accountName || 'Cash'})`;
    } else if (tx.type === 'customer_return') {
      credit = tx.remainingAmount > 0 ? tx.remainingAmount : tx.total;
      desc = `Customer Return (${tx.referenceNumber})`;
    } else {
      continue;
    }

    const net = debit - credit;

    if (from && tx.date < from) {
      running += net;
      openingBalance = running;
      continue;
    }
    if (to && tx.date > to) {
      continue;
    }

    if (tx.type === 'sale') {
      totalSales += tx.total;
      totalPayments += tx.paidAmount;
    } else if (tx.type === 'customer_payment') {
      totalPayments += tx.total;
    } else if (tx.type === 'customer_return') {
      totalReturns += tx.total;
    }

    running += net;
    lines.push({
      transactionId: tx.id,
      date: tx.date,
      referenceNumber: tx.referenceNumber,
      description: desc,
      debit,
      credit,
      balance: running,
    });
  }

  return {
    openingBalance,
    totalSales,
    totalPayments,
    totalReturns,
    closingBalance: openingBalance + totalSales - totalPayments - totalReturns,
    lines,
  };
}
