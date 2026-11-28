import type { Account, Customer, Product, StockMovement, Transaction, Vendor } from '../../types/domain';
import { calculateInventoryValue } from './inventory';
import { calculateCashBalance } from './ledger';
import { calculatePayables } from './payables';
import { calculateNetProfit } from './profit';
import { calculateReceivables } from './receivables';

export interface CapitalSummary {
  initialCapital: number;
  additionalCapital: number;
  totalCapitalInjected: number;
  withdrawals: number;
  currentCapital: number;
}

export function calculateCapital(transactions: Transaction[]): CapitalSummary {
  const investments = transactions
    .filter((t) => t.type === 'capital_investment' && t.status !== 'cancelled' && t.status !== 'draft')
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

  let initialCapital = 0;
  let additionalCapital = 0;

  investments.forEach((tx, index) => {
    if (index === 0) initialCapital += tx.total;
    else additionalCapital += tx.total;
  });

  let withdrawals = 0;
  for (const tx of transactions) {
    if (tx.type === 'owner_withdrawal' && tx.status !== 'cancelled' && tx.status !== 'draft') {
      withdrawals += tx.total;
    }
  }

  const totalCapitalInjected = initialCapital + additionalCapital;
  const currentCapital = totalCapitalInjected - withdrawals;

  return {
    initialCapital,
    additionalCapital,
    totalCapitalInjected,
    withdrawals,
    currentCapital,
  };
}

export interface FinancialPosition {
  cashAndBank: number;
  receivables: number;
  inventory: number;
  totalAssets: number;
  payables: number;
  totalLiabilities: number;
  capital: CapitalSummary;
  retainedEarnings: number;
  totalEquity: number;
}

export function getFinancialPosition(params: {
  accounts: Account[];
  customers: Customer[];
  vendors: Vendor[];
  products: Product[];
  movements: StockMovement[];
  transactions: Transaction[];
}): FinancialPosition {
  const cashAndBank = calculateCashBalance(params.accounts, params.transactions);
  const receivables = calculateReceivables(params.customers, params.transactions);
  const inventory = calculateInventoryValue(params.products, params.movements);
  const totalAssets = cashAndBank + receivables + inventory;

  const payables = calculatePayables(params.vendors, params.transactions);
  const totalLiabilities = payables;

  const capital = calculateCapital(params.transactions);
  const retainedEarnings = calculateNetProfit(params.transactions);
  const totalEquity = capital.currentCapital + retainedEarnings;

  return {
    cashAndBank,
    receivables,
    inventory,
    totalAssets,
    payables,
    totalLiabilities,
    capital,
    retainedEarnings,
    totalEquity,
  };
}
