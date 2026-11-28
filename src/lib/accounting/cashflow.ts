import type { Account, Transaction } from '../../types/domain';
import { getTransactionAccountDelta } from './ledger';

export interface CashFlowReport {
  openingCash: number;
  cashFromSales: number;
  customerPayments: number;
  capitalInflows: number;
  vendorReturnsCash: number;
  vendorPayments: number;
  cashPurchases: number;
  expensesPaid: number;
  ownerWithdrawals: number;
  customerRefunds: number;
  totalInflows: number;
  totalOutflows: number;
  netCashFlow: number;
  closingCash: number;
}

export function calculateCashFlow(
  accounts: Account[],
  transactions: Transaction[],
  from?: string,
  to?: string
): CashFlowReport {
  let openingCash = accounts.reduce((sum, a) => sum + a.openingBalance, 0);

  let cashFromSales = 0;
  let customerPayments = 0;
  let capitalInflows = 0;
  let vendorReturnsCash = 0;

  let vendorPayments = 0;
  let cashPurchases = 0;
  let expensesPaid = 0;
  let ownerWithdrawals = 0;
  let customerRefunds = 0;

  const sorted = [...transactions]
    .filter((t) => t.status !== 'cancelled' && t.status !== 'draft')
    .sort((a, b) => a.date.localeCompare(b.date));

  for (const tx of sorted) {
    if (from && tx.date < from) {
      for (const acc of accounts) {
        openingCash += getTransactionAccountDelta(tx, acc.id);
      }
      continue;
    }
    if (to && tx.date > to) continue;

    switch (tx.type) {
      case 'sale':
        cashFromSales += tx.paidAmount;
        break;
      case 'customer_payment':
        customerPayments += tx.total;
        break;
      case 'capital_investment':
        capitalInflows += tx.total;
        break;
      case 'vendor_return':
        vendorReturnsCash += tx.paidAmount;
        break;
      case 'purchase':
        cashPurchases += tx.paidAmount;
        break;
      case 'vendor_payment':
        vendorPayments += tx.total;
        break;
      case 'expense':
        expensesPaid += tx.total;
        break;
      case 'owner_withdrawal':
        ownerWithdrawals += tx.total;
        break;
      case 'customer_return':
        customerRefunds += tx.paidAmount;
        break;
      case 'transfer':
        // Internal transfers cancel out across total cash
        break;
    }
  }

  const totalInflows = cashFromSales + customerPayments + capitalInflows + vendorReturnsCash;
  const totalOutflows = cashPurchases + vendorPayments + expensesPaid + ownerWithdrawals + customerRefunds;
  const netCashFlow = totalInflows - totalOutflows;
  const closingCash = openingCash + netCashFlow;

  return {
    openingCash,
    cashFromSales,
    customerPayments,
    capitalInflows,
    vendorReturnsCash,
    vendorPayments,
    cashPurchases,
    expensesPaid,
    ownerWithdrawals,
    customerRefunds,
    totalInflows,
    totalOutflows,
    netCashFlow,
    closingCash,
  };
}
