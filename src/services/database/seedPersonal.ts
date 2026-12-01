import { db } from './db';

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
}
