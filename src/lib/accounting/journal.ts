import type { JournalEntry, JournalLine, Transaction } from '../../types/domain';

function makeId(): string {
  return `je_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Generates balanced double-entry journal lines for any transaction in the central engine.
 * Every entry satisfies sum(debits) === sum(credits) in integer minor units.
 */
export function buildJournalEntryForTransaction(tx: Transaction): JournalEntry | null {
  if (tx.status === 'cancelled' || tx.status === 'draft') {
    return null;
  }

  const lines: JournalLine[] = [];

  switch (tx.type) {
    case 'sale': {
      // Cash/Bank increases by paidAmount; Receivable increases by remainingAmount; Sales Revenue increases by total
      if (tx.paidAmount > 0) {
        lines.push({ accountCode: 'cash_and_bank', debit: tx.paidAmount, credit: 0 });
      }
      if (tx.remainingAmount > 0) {
        lines.push({ accountCode: 'accounts_receivable', debit: tx.remainingAmount, credit: 0 });
      }
      if (tx.total > 0) {
        lines.push({ accountCode: 'sales_revenue', debit: 0, credit: tx.total });
      }
      // COGS & Inventory reduction
      if (tx.cogsTotal > 0) {
        lines.push({ accountCode: 'cogs', debit: tx.cogsTotal, credit: 0 });
        lines.push({ accountCode: 'inventory', debit: 0, credit: tx.cogsTotal });
      }
      break;
    }

    case 'customer_payment': {
      if (tx.total > 0) {
        lines.push({ accountCode: 'cash_and_bank', debit: tx.total, credit: 0 });
        lines.push({ accountCode: 'accounts_receivable', debit: 0, credit: tx.total });
      }
      break;
    }

    case 'purchase': {
      if (tx.total > 0) {
        lines.push({ accountCode: 'inventory', debit: tx.total, credit: 0 });
      }
      if (tx.paidAmount > 0) {
        lines.push({ accountCode: 'cash_and_bank', debit: 0, credit: tx.paidAmount });
      }
      if (tx.remainingAmount > 0) {
        lines.push({ accountCode: 'accounts_payable', debit: 0, credit: tx.remainingAmount });
      }
      break;
    }

    case 'vendor_payment': {
      if (tx.total > 0) {
        lines.push({ accountCode: 'accounts_payable', debit: tx.total, credit: 0 });
        lines.push({ accountCode: 'cash_and_bank', debit: 0, credit: tx.total });
      }
      break;
    }

    case 'expense': {
      if (tx.total > 0) {
        lines.push({ accountCode: 'operating_expense', debit: tx.total, credit: 0 });
        lines.push({ accountCode: 'cash_and_bank', debit: 0, credit: tx.total });
      }
      break;
    }

    case 'transfer': {
      // Asset-to-asset transfer: no revenue, no expense, net cash unchanged
      if (tx.total > 0) {
        lines.push({ accountCode: 'cash_and_bank', debit: tx.total, credit: 0 });
        lines.push({ accountCode: 'cash_and_bank', debit: 0, credit: tx.total });
      }
      break;
    }

    case 'capital_investment': {
      if (tx.total > 0) {
        lines.push({ accountCode: 'cash_and_bank', debit: tx.total, credit: 0 });
        lines.push({ accountCode: 'owner_capital', debit: 0, credit: tx.total });
      }
      break;
    }

    case 'owner_withdrawal': {
      // Owner withdrawal reduces Cash and increases Owner Drawings (NOT an operating expense)
      if (tx.total > 0) {
        lines.push({ accountCode: 'owner_drawings', debit: tx.total, credit: 0 });
        lines.push({ accountCode: 'cash_and_bank', debit: 0, credit: tx.total });
      }
      break;
    }

    case 'customer_return': {
      // Reverses revenue & receivable (or cash refund) and restores inventory
      if (tx.total > 0) {
        lines.push({ accountCode: 'sales_revenue', debit: tx.total, credit: 0 });
        if (tx.paidAmount > 0) {
          lines.push({ accountCode: 'cash_and_bank', debit: 0, credit: tx.paidAmount });
        }
        if (tx.remainingAmount > 0) {
          lines.push({ accountCode: 'accounts_receivable', debit: 0, credit: tx.remainingAmount });
        }
      }
      if (tx.cogsTotal > 0) {
        lines.push({ accountCode: 'inventory', debit: tx.cogsTotal, credit: 0 });
        lines.push({ accountCode: 'cogs', debit: 0, credit: tx.cogsTotal });
      }
      break;
    }

    case 'vendor_return': {
      if (tx.total > 0) {
        if (tx.paidAmount > 0) {
          lines.push({ accountCode: 'cash_and_bank', debit: tx.paidAmount, credit: 0 });
        }
        if (tx.remainingAmount > 0) {
          lines.push({ accountCode: 'accounts_payable', debit: tx.remainingAmount, credit: 0 });
        }
        lines.push({ accountCode: 'inventory', debit: 0, credit: tx.total });
      }
      break;
    }

    case 'inventory_adjustment': {
      // Handled via stock movement valuation; damage/shrinkage maps to COGS/adjustment
      if (tx.total > 0) {
        lines.push({ accountCode: 'cogs', debit: tx.total, credit: 0 });
        lines.push({ accountCode: 'inventory', debit: 0, credit: tx.total });
      }
      break;
    }
  }

  return {
    id: makeId(),
    businessId: tx.businessId,
    transactionId: tx.id,
    referenceNumber: tx.referenceNumber,
    date: tx.date,
    description: `${tx.type.replace(/_/g, ' ')} (${tx.referenceNumber})`,
    lines,
    createdAt: tx.createdAt,
  };
}

export function isJournalBalanced(entry: JournalEntry): boolean {
  let debits = 0;
  let credits = 0;
  for (const line of entry.lines) {
    debits += line.debit;
    credits += line.credit;
  }
  return debits === credits;
}
