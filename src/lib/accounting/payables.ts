import { daysBetween, getAgingBucket, type AgingBucket } from '../formatting/date';
import type { Transaction, Vendor } from '../../types/domain';
import type { StatementLine } from './receivables';

export interface VendorSummary {
  vendor: Vendor;
  totalPurchases: number;
  totalPaid: number;
  totalReturns: number;
  outstanding: number;
  oldestUnpaidDate?: string;
  agingDays: number;
  agingBucket: AgingBucket;
}

export function calculateVendorBalance(vendor: Vendor, transactions: Transaction[]): number {
  let balance = vendor.openingBalance;
  for (const tx of transactions) {
    if (tx.vendorId !== vendor.id || tx.status === 'cancelled' || tx.status === 'draft') continue;
    if (tx.type === 'purchase') {
      balance += tx.remainingAmount;
    } else if (tx.type === 'vendor_payment') {
      balance -= tx.total;
    } else if (tx.type === 'vendor_return') {
      balance -= tx.remainingAmount;
    }
  }
  return balance;
}

export function calculatePayables(vendors: Vendor[], transactions: Transaction[]): number {
  let total = 0;
  for (const v of vendors) {
    const bal = calculateVendorBalance(v, transactions);
    if (bal > 0) total += bal;
  }
  return total;
}

export function getVendorSummary(vendor: Vendor, transactions: Transaction[]): VendorSummary {
  let totalPurchases = 0;
  let totalPaidOnPurchases = 0;
  let standalonePayments = 0;
  let totalReturns = 0;
  let oldestUnpaidDate: string | undefined;

  const vendorTxs = transactions
    .filter((t) => t.vendorId === vendor.id && t.status !== 'cancelled' && t.status !== 'draft')
    .sort((a, b) => a.date.localeCompare(b.date));

  for (const tx of vendorTxs) {
    if (tx.type === 'purchase') {
      totalPurchases += tx.total;
      totalPaidOnPurchases += tx.paidAmount;
      if (tx.remainingAmount > 0 && !oldestUnpaidDate) {
        oldestUnpaidDate = tx.date;
      }
    } else if (tx.type === 'vendor_payment') {
      standalonePayments += tx.total;
    } else if (tx.type === 'vendor_return') {
      totalReturns += tx.total;
    }
  }

  const outstanding = calculateVendorBalance(vendor, transactions);
  const agingDays = outstanding > 0 && oldestUnpaidDate ? daysBetween(oldestUnpaidDate) : 0;

  return {
    vendor,
    totalPurchases,
    totalPaid: totalPaidOnPurchases + standalonePayments,
    totalReturns,
    outstanding,
    oldestUnpaidDate,
    agingDays,
    agingBucket: getAgingBucket(agingDays),
  };
}

export function getPayablesAging(vendors: Vendor[], transactions: Transaction[]) {
  const summaries = vendors
    .map((v) => getVendorSummary(v, transactions))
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

export function getVendorStatement(
  vendor: Vendor,
  transactions: Transaction[],
  from?: string,
  to?: string
): {
  openingBalance: number;
  totalPurchases: number;
  totalPayments: number;
  totalReturns: number;
  closingBalance: number;
  lines: StatementLine[];
} {
  const sorted = transactions
    .filter((t) => t.vendorId === vendor.id && t.status !== 'cancelled' && t.status !== 'draft')
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

  let running = vendor.openingBalance;
  let openingBalance = vendor.openingBalance;
  let totalPurchases = 0;
  let totalPayments = 0;
  let totalReturns = 0;
  const lines: StatementLine[] = [];

  for (const tx of sorted) {
    let credit = 0; // increases payable
    let debit = 0; // decreases payable
    let desc = '';

    if (tx.type === 'purchase') {
      credit = tx.total;
      debit = tx.paidAmount;
      const itemSummary = tx.items?.map((i) => `${i.productName} × ${i.quantity}`).join(', ') || 'Purchase';
      desc = itemSummary;
    } else if (tx.type === 'vendor_payment') {
      debit = tx.total;
      desc = `Payment to vendor (${tx.accountName || 'Cash'})`;
    } else if (tx.type === 'vendor_return') {
      debit = tx.remainingAmount > 0 ? tx.remainingAmount : tx.total;
      desc = `Vendor Return (${tx.referenceNumber})`;
    } else {
      continue;
    }

    const net = credit - debit;

    if (from && tx.date < from) {
      running += net;
      openingBalance = running;
      continue;
    }
    if (to && tx.date > to) {
      continue;
    }

    if (tx.type === 'purchase') {
      totalPurchases += tx.total;
      totalPayments += tx.paidAmount;
    } else if (tx.type === 'vendor_payment') {
      totalPayments += tx.total;
    } else if (tx.type === 'vendor_return') {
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
    totalPurchases,
    totalPayments,
    totalReturns,
    closingBalance: openingBalance + totalPurchases - totalPayments - totalReturns,
    lines,
  };
}
