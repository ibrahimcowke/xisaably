import { describe, expect, it } from 'vitest';
import { calculateCapital } from '../balance-sheet';
import { calculateCashFlow } from '../cashflow';
import { calculateInventoryValue, calculateProductStock } from '../inventory';
import { buildJournalEntryForTransaction, isJournalBalanced } from '../journal';
import { calculateAccountBalance, calculateCashBalance } from '../ledger';
import { calculatePayables, calculateVendorBalance } from '../payables';
import { calculatePeriodProfitLoss } from '../profit';
import { calculateCustomerBalance, calculateReceivables } from '../receivables';
import { toMinorUnits } from '../../formatting/money';
import type { Account, Customer, Product, StockMovement, Transaction, Vendor } from '../../../types/domain';

const bizId = 'biz_test';
const cashAcc: Account = {
  id: 'acc_cash',
  businessId: bizId,
  name: 'Cash',
  type: 'cash',
  openingBalance: toMinorUnits(1000),
  createdAt: '2026-11-01T00:00:00Z',
};
const evcAcc: Account = {
  id: 'acc_evc',
  businessId: bizId,
  name: 'EVC Plus',
  type: 'evc_plus',
  openingBalance: toMinorUnits(0),
  createdAt: '2026-11-01T00:00:00Z',
};
const customer: Customer = {
  id: 'cust_1',
  businessId: bizId,
  code: 'CUS-1001',
  name: 'Ahmed Ali',
  phone: '+252610000000',
  address: 'Mogadishu',
  status: 'active',
  createdAt: '2026-11-01T00:00:00Z',
};
const vendor: Vendor = {
  id: 'ven_1',
  businessId: bizId,
  name: 'ABC Supplier',
  phone: '+252610000001',
  address: 'Mogadishu',
  openingBalance: 0,
  status: 'active',
  createdAt: '2026-11-01T00:00:00Z',
};
const product: Product = {
  id: 'prod_rice',
  businessId: bizId,
  name: 'Rice 50kg',
  sku: 'RICE-50',
  category: 'Grains',
  unit: 'bag',
  purchaseCost: toMinorUnits(60),
  sellingPrice: toMinorUnits(100),
  minStock: 5,
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-01T00:00:00Z',
};

describe('Hisaably Accounting Engine QA', () => {
  it('avoids floating point drift on money minor units', () => {
    expect(toMinorUnits(10.5)).toBe(1050);
    expect(toMinorUnits('10.50')).toBe(1050);
    expect(toMinorUnits(0.1) + toMinorUnits(0.2)).toBe(30);
  });

  it('handles Cash Sale ($100, COGS $60) accurately', () => {
    const tx: Transaction = {
      id: 'tx_1',
      businessId: bizId,
      type: 'sale',
      referenceNumber: 'INV-1001',
      date: '2026-11-27',
      customerId: customer.id,
      customerName: customer.name,
      accountId: cashAcc.id,
      accountName: cashAcc.name,
      items: [
        {
          productId: product.id,
          productName: product.name,
          unit: 'bag',
          quantity: 1,
          unitPrice: toMinorUnits(100),
          unitCost: toMinorUnits(60),
          total: toMinorUnits(100),
        },
      ],
      subtotal: toMinorUnits(100),
      discount: 0,
      additionalCosts: 0,
      total: toMinorUnits(100),
      paidAmount: toMinorUnits(100),
      remainingAmount: 0,
      cogsTotal: toMinorUnits(60),
      status: 'paid',
      createdBy: 'usr_1',
      createdAt: '2026-11-27T10:00:00Z',
      syncStatus: 'synced',
    };

    const je = buildJournalEntryForTransaction(tx)!;
    expect(isJournalBalanced(je)).toBe(true);
    expect(calculateAccountBalance(cashAcc, [tx])).toBe(toMinorUnits(1100));
    expect(calculateCustomerBalance(customer.id, [tx])).toBe(0);
    const pnl = calculatePeriodProfitLoss([tx]);
    expect(pnl.netRevenue).toBe(toMinorUnits(100));
    expect(pnl.cogs).toBe(toMinorUnits(60));
    expect(pnl.grossProfit).toBe(toMinorUnits(40));
  });

  it('handles Credit Sale ($100, Paid $30) and Customer Payment ($70)', () => {
    const sale: Transaction = {
      id: 'tx_2',
      businessId: bizId,
      type: 'sale',
      referenceNumber: 'INV-1002',
      date: '2026-11-27',
      customerId: customer.id,
      customerName: customer.name,
      accountId: cashAcc.id,
      subtotal: toMinorUnits(100),
      discount: 0,
      additionalCosts: 0,
      total: toMinorUnits(100),
      paidAmount: toMinorUnits(30),
      remainingAmount: toMinorUnits(70),
      cogsTotal: toMinorUnits(60),
      status: 'partially_paid',
      createdBy: 'usr_1',
      createdAt: '2026-11-27T10:00:00Z',
      syncStatus: 'synced',
    };

    expect(isJournalBalanced(buildJournalEntryForTransaction(sale)!)).toBe(true);
    expect(calculateAccountBalance(cashAcc, [sale])).toBe(toMinorUnits(1030));
    expect(calculateReceivables([customer], [sale])).toBe(toMinorUnits(70));

    const payment: Transaction = {
      id: 'tx_3',
      businessId: bizId,
      type: 'customer_payment',
      referenceNumber: 'PAY-1003',
      date: '2026-11-27',
      customerId: customer.id,
      customerName: customer.name,
      accountId: cashAcc.id,
      subtotal: toMinorUnits(70),
      discount: 0,
      additionalCosts: 0,
      total: toMinorUnits(70),
      paidAmount: toMinorUnits(70),
      remainingAmount: 0,
      cogsTotal: 0,
      status: 'paid',
      createdBy: 'usr_1',
      createdAt: '2026-11-27T11:00:00Z',
      syncStatus: 'synced',
    };

    expect(isJournalBalanced(buildJournalEntryForTransaction(payment)!)).toBe(true);
    expect(calculateAccountBalance(cashAcc, [sale, payment])).toBe(toMinorUnits(1100));
    expect(calculateCustomerBalance(customer.id, [sale, payment])).toBe(0);
  });

  it('handles Credit Purchase ($500) and Vendor Payment ($200)', () => {
    const purchase: Transaction = {
      id: 'tx_4',
      businessId: bizId,
      type: 'purchase',
      referenceNumber: 'PUR-1004',
      date: '2026-11-27',
      vendorId: vendor.id,
      vendorName: vendor.name,
      accountId: cashAcc.id,
      subtotal: toMinorUnits(500),
      discount: 0,
      additionalCosts: 0,
      total: toMinorUnits(500),
      paidAmount: 0,
      remainingAmount: toMinorUnits(500),
      cogsTotal: 0,
      status: 'credit',
      createdBy: 'usr_1',
      createdAt: '2026-11-27T12:00:00Z',
      syncStatus: 'synced',
    };

    expect(isJournalBalanced(buildJournalEntryForTransaction(purchase)!)).toBe(true);
    expect(calculatePayables([vendor], [purchase])).toBe(toMinorUnits(500));

    const vPay: Transaction = {
      id: 'tx_5',
      businessId: bizId,
      type: 'vendor_payment',
      referenceNumber: 'VPAY-1005',
      date: '2026-11-27',
      vendorId: vendor.id,
      vendorName: vendor.name,
      accountId: cashAcc.id,
      subtotal: toMinorUnits(200),
      discount: 0,
      additionalCosts: 0,
      total: toMinorUnits(200),
      paidAmount: toMinorUnits(200),
      remainingAmount: 0,
      cogsTotal: 0,
      status: 'paid',
      createdBy: 'usr_1',
      createdAt: '2026-11-27T13:00:00Z',
      syncStatus: 'synced',
    };

    expect(isJournalBalanced(buildJournalEntryForTransaction(vPay)!)).toBe(true);
    expect(calculateVendorBalance(vendor, [purchase, vPay])).toBe(toMinorUnits(300));
    expect(calculateAccountBalance(cashAcc, [purchase, vPay])).toBe(toMinorUnits(800));
  });

  it('handles Expense ($100), Transfer ($100), and Owner Withdrawal ($200) without mixing them', () => {
    const expense: Transaction = {
      id: 'tx_6',
      businessId: bizId,
      type: 'expense',
      expenseCategory: 'rent',
      referenceNumber: 'EXP-1006',
      date: '2026-11-27',
      accountId: cashAcc.id,
      subtotal: toMinorUnits(100),
      discount: 0,
      additionalCosts: 0,
      total: toMinorUnits(100),
      paidAmount: toMinorUnits(100),
      remainingAmount: 0,
      cogsTotal: 0,
      status: 'paid',
      createdBy: 'usr_1',
      createdAt: '2026-11-27T14:00:00Z',
      syncStatus: 'synced',
    };

    const transfer: Transaction = {
      id: 'tx_7',
      businessId: bizId,
      type: 'transfer',
      referenceNumber: 'TRF-1007',
      date: '2026-11-27',
      accountId: cashAcc.id,
      toAccountId: evcAcc.id,
      subtotal: toMinorUnits(100),
      discount: 0,
      additionalCosts: 0,
      total: toMinorUnits(100),
      paidAmount: toMinorUnits(100),
      remainingAmount: 0,
      cogsTotal: 0,
      status: 'paid',
      createdBy: 'usr_1',
      createdAt: '2026-11-27T15:00:00Z',
      syncStatus: 'synced',
    };

    const withdrawal: Transaction = {
      id: 'tx_8',
      businessId: bizId,
      type: 'owner_withdrawal',
      referenceNumber: 'DRW-1008',
      date: '2026-11-27',
      accountId: cashAcc.id,
      subtotal: toMinorUnits(200),
      discount: 0,
      additionalCosts: 0,
      total: toMinorUnits(200),
      paidAmount: toMinorUnits(200),
      remainingAmount: 0,
      cogsTotal: 0,
      status: 'paid',
      createdBy: 'usr_1',
      createdAt: '2026-11-27T16:00:00Z',
      syncStatus: 'synced',
    };

    const txs = [expense, transfer, withdrawal];
    // Cash: 1000 - 100 (exp) - 100 (trf) - 200 (withdrawal) = 600
    expect(calculateAccountBalance(cashAcc, txs)).toBe(toMinorUnits(600));
    // EVC: 0 + 100 = 100
    expect(calculateAccountBalance(evcAcc, txs)).toBe(toMinorUnits(100));
    // Total cash across accounts: 700 (transfer did not change total cash)
    expect(calculateCashBalance([cashAcc, evcAcc], txs)).toBe(toMinorUnits(700));
    // P&L: ONLY expense ($100) affects operating expenses; transfer & withdrawal do NOT!
    const pnl = calculatePeriodProfitLoss(txs);
    expect(pnl.expenses).toBe(toMinorUnits(100));
    expect(pnl.netProfit).toBe(toMinorUnits(-100));
    // Capital tracks withdrawal ($200)
    expect(calculateCapital(txs).withdrawals).toBe(toMinorUnits(200));
    // Cashflow tracks closing cash ($700)
    expect(calculateCashFlow([cashAcc, evcAcc], txs).closingCash).toBe(toMinorUnits(700));
  });

  it('computes movement-based inventory and valuation accurately', () => {
    const movements: StockMovement[] = [
      {
        id: 'm1',
        businessId: bizId,
        productId: product.id,
        productName: product.name,
        type: 'opening',
        quantityDelta: 10,
        unitCost: toMinorUnits(60),
        totalCost: toMinorUnits(600),
        referenceId: 'r1',
        reason: 'Opening',
        date: '2026-11-01',
        createdAt: '2026-11-01T00:00:00Z',
      },
      {
        id: 'm2',
        businessId: bizId,
        productId: product.id,
        productName: product.name,
        type: 'sale',
        quantityDelta: -3,
        unitCost: toMinorUnits(60),
        totalCost: toMinorUnits(180),
        referenceId: 'r2',
        reason: 'Sale',
        date: '2026-11-02',
        createdAt: '2026-11-02T00:00:00Z',
      },
    ];

    expect(calculateProductStock(product.id, movements)).toBe(7);
    expect(calculateInventoryValue([product], movements)).toBe(toMinorUnits(420));
  });
});
