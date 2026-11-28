import type { Account, Transaction } from '../../types/domain';

export interface AccountMovement {
  transactionId: string;
  date: string;
  createdAt: string;
  referenceNumber: string;
  type: Transaction['type'];
  description: string;
  moneyIn: number;
  moneyOut: number;
  balance: number;
}

/**
 * Returns the signed cash delta (+in, -out) a single transaction has on a specific account.
 */
export function getTransactionAccountDelta(tx: Transaction, accountId: string): number {
  if (tx.status === 'cancelled' || tx.status === 'draft') return 0;

  switch (tx.type) {
    case 'sale':
      return tx.accountId === accountId ? tx.paidAmount : 0;
    case 'customer_payment':
    case 'capital_investment':
      return tx.accountId === accountId ? tx.total : 0;
    case 'purchase':
      return tx.accountId === accountId ? -tx.paidAmount : 0;
    case 'vendor_payment':
    case 'expense':
    case 'owner_withdrawal':
      return tx.accountId === accountId ? -tx.total : 0;
    case 'customer_return':
      return tx.accountId === accountId ? -tx.paidAmount : 0;
    case 'vendor_return':
      return tx.accountId === accountId ? tx.paidAmount : 0;
    case 'transfer': {
      let delta = 0;
      if (tx.accountId === accountId) delta -= tx.total;
      if (tx.toAccountId === accountId) delta += tx.total;
      return delta;
    }
    default:
      return 0;
  }
}

export function calculateAccountBalance(account: Account, transactions: Transaction[]): number {
  let balance = account.openingBalance;
  for (const tx of transactions) {
    balance += getTransactionAccountDelta(tx, account.id);
  }
  return balance;
}

export function calculateCashBalance(accounts: Account[], transactions: Transaction[]): number {
  let total = 0;
  for (const acc of accounts) {
    total += calculateAccountBalance(acc, transactions);
  }
  return total;
}

export function getAccountStatement(
  account: Account,
  transactions: Transaction[],
  from?: string,
  to?: string
): {
  openingBalance: number;
  moneyIn: number;
  moneyOut: number;
  closingBalance: number;
  movements: AccountMovement[];
} {
  const sorted = [...transactions]
    .filter((t) => t.status !== 'cancelled' && t.status !== 'draft')
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

  let running = account.openingBalance;
  let openingBalance = account.openingBalance;
  let moneyIn = 0;
  let moneyOut = 0;
  const movements: AccountMovement[] = [];

  for (const tx of sorted) {
    const delta = getTransactionAccountDelta(tx, account.id);
    if (delta === 0) continue;

    if (from && tx.date < from) {
      running += delta;
      openingBalance = running;
      continue;
    }
    if (to && tx.date > to) {
      continue;
    }

    running += delta;
    const inAmt = delta > 0 ? delta : 0;
    const outAmt = delta < 0 ? Math.abs(delta) : 0;
    moneyIn += inAmt;
    moneyOut += outAmt;

    const label =
      tx.customerName ||
      tx.vendorName ||
      (tx.type === 'transfer'
        ? `${tx.accountName ?? 'Account'} → ${tx.toAccountName ?? 'Account'}`
        : tx.notes || tx.type.replace(/_/g, ' '));

    movements.push({
      transactionId: tx.id,
      date: tx.date,
      createdAt: tx.createdAt,
      referenceNumber: tx.referenceNumber,
      type: tx.type,
      description: label,
      moneyIn: inAmt,
      moneyOut: outAmt,
      balance: running,
    });
  }

  return {
    openingBalance,
    moneyIn,
    moneyOut,
    closingBalance: openingBalance + moneyIn - moneyOut,
    movements,
  };
}
