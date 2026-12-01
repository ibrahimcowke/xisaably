import { toISODate } from '../../lib/formatting/date';
import { toMinorUnits } from '../../lib/formatting/money';
import type {
  PersonalBudget,
  PersonalDebt,
  PersonalGoal,
  PersonalTransaction,
} from '../../types/domain';
import { db } from './db';

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toISODate(d);
}

export const PERSONAL_INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business Draw',
  'Bonus & Commission',
  'Rental',
  'Investment',
  'Dividends',
  'Side Hustle',
  'Refunds',
  'Gift',
  'Allowance',
  'Scholarship / Grant',
  'Other Income',
];

export const PERSONAL_EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Coffee & Tea',
  'Groceries',
  'Housing & Rent',
  'Utilities',
  'Water & Gas',
  'Internet & Phone',
  'Mobile Top-Up',
  'Transport & Fuel',
  'Flights & Travel',
  'Healthcare',
  'Pharmacy',
  'Insurance',
  'Education',
  'Books & Courses',
  'Family & Support',
  'Kids & Baby',
  'Gifts & Occasions',
  'Shopping',
  'Clothing',
  'Electronics',
  'Subscriptions',
  'Entertainment',
  'Fitness & Gym',
  'Charity / Zakat',
  'Taxes & Fees',
  'Bank Fees',
  'Maintenance & Repair',
  'Other',
];

export const DEFAULT_BOOK_ID = 'book_personal';

export async function ensureDefaultCashBook(): Promise<void> {
  const bookCount = await db.cashBooks.count();
  if (bookCount === 0) {
    await db.cashBooks.add({
      id: DEFAULT_BOOK_ID,
      name: 'Personal Book',
      description: 'Main personal income & expense cashbook',
      color: '#0E5A43',
      isDefault: true,
      createdAt: new Date().toISOString(),
    });
  }
}

export async function ensurePersonalSeeded(): Promise<void> {
  await ensureDefaultCashBook();
  const count = await db.personalTransactions.count();
  if (count > 0) return;

  const thisMonth = toISODate().slice(0, 7);

  const txs: PersonalTransaction[] = [
    {
      id: 'ptx_1',
      kind: 'income',
      title: 'Monthly Salary',
      category: 'Salary',
      amount: toMinorUnits(2400),
      accountId: 'acc_bank',
      accountName: 'Salaam Somali Bank',
      date: daysAgo(12),
      recurring: 'monthly',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'ptx_2',
      kind: 'income',
      title: 'UI Consulting Project',
      category: 'Freelance',
      amount: toMinorUnits(650),
      accountId: 'acc_evc',
      accountName: 'EVC Plus',
      date: daysAgo(5),
      recurring: 'none',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'ptx_3',
      kind: 'expense',
      title: 'Apartment Rent',
      category: 'Housing & Rent',
      amount: toMinorUnits(550),
      accountId: 'acc_bank',
      accountName: 'Salaam Somali Bank',
      date: daysAgo(10),
      recurring: 'monthly',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'ptx_4',
      kind: 'expense',
      title: 'Family Groceries & Market',
      category: 'Groceries',
      amount: toMinorUnits(185),
      accountId: 'acc_evc',
      accountName: 'EVC Plus',
      date: daysAgo(4),
      recurring: 'weekly',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'ptx_5',
      kind: 'expense',
      title: 'Electricity & Fiber Internet',
      category: 'Utilities',
      amount: toMinorUnits(95),
      accountId: 'acc_evc',
      accountName: 'EVC Plus',
      date: daysAgo(3),
      recurring: 'monthly',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'ptx_6',
      kind: 'expense',
      title: 'Fuel & City Transport',
      category: 'Transport & Fuel',
      amount: toMinorUnits(60),
      accountId: 'acc_cash',
      accountName: 'Main Cash Register',
      date: daysAgo(2),
      recurring: 'none',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'ptx_7',
      kind: 'expense',
      title: 'Parents Monthly Support',
      category: 'Family & Support',
      amount: toMinorUnits(300),
      accountId: 'acc_evc',
      accountName: 'EVC Plus',
      date: daysAgo(1),
      recurring: 'monthly',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'ptx_8',
      kind: 'expense',
      title: 'Coffee & Lunch',
      category: 'Food & Dining',
      amount: toMinorUnits(28),
      accountId: 'acc_cash',
      accountName: 'Main Cash Register',
      date: daysAgo(0),
      recurring: 'none',
      createdAt: new Date().toISOString(),
    },
  ];

  const budgets: PersonalBudget[] = [
    { id: 'pbd_1', category: 'Housing & Rent', monthlyLimit: toMinorUnits(600), month: thisMonth },
    { id: 'pbd_2', category: 'Groceries', monthlyLimit: toMinorUnits(300), month: thisMonth },
    { id: 'pbd_3', category: 'Food & Dining', monthlyLimit: toMinorUnits(120), month: thisMonth },
    { id: 'pbd_4', category: 'Transport & Fuel', monthlyLimit: toMinorUnits(100), month: thisMonth },
    { id: 'pbd_5', category: 'Family & Support', monthlyLimit: toMinorUnits(350), month: thisMonth },
  ];

  const goals: PersonalGoal[] = [
    {
      id: 'pgl_1',
      name: 'Emergency Reserve (6 Months)',
      targetAmount: toMinorUnits(5000),
      savedAmount: toMinorUnits(2850),
      deadline: '2027-06-01',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'pgl_2',
      name: 'New Laptop & Workstation',
      targetAmount: toMinorUnits(1800),
      savedAmount: toMinorUnits(1100),
      deadline: '2027-02-01',
      createdAt: new Date().toISOString(),
    },
  ];

  const debts: PersonalDebt[] = [
    {
      id: 'pdb_1',
      direction: 'lent',
      personName: 'Hassan Nur',
      phone: '+252 61 555 1200',
      amount: toMinorUnits(400),
      paidAmount: toMinorUnits(150),
      dueDate: daysAgo(-14),
      notes: 'Personal loan until month end',
      status: 'open',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'pdb_2',
      direction: 'borrowed',
      personName: 'Khadija Omar',
      phone: '+252 61 555 4499',
      amount: toMinorUnits(250),
      paidAmount: 0,
      dueDate: daysAgo(-20),
      notes: 'Short-term advance',
      status: 'open',
      createdAt: new Date().toISOString(),
    },
  ];

  await db.transaction(
    'rw',
    [db.personalTransactions, db.personalBudgets, db.personalGoals, db.personalDebts],
    async () => {
      await db.personalTransactions.bulkPut(txs);
      await db.personalBudgets.bulkPut(budgets);
      await db.personalGoals.bulkPut(goals);
      await db.personalDebts.bulkPut(debts);
    }
  );
}
