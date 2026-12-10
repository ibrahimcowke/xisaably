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
export const DEFAULT_BOOK_NAME = 'Mohamed';
const LEGACY_DEFAULT_BOOK_NAMES = new Set(['personal book', 'main cashbook']);

export async function ensureDefaultCashBook(): Promise<void> {
  const bookCount = await db.cashBooks.count();
  if (bookCount === 0) {
    await db.cashBooks.add({
      id: DEFAULT_BOOK_ID,
      name: DEFAULT_BOOK_NAME,
      description: 'Main personal income & expense cashbook',
      color: '#0E5A43',
      isDefault: true,
      createdAt: new Date().toISOString(),
    });
    return;
  }

  const defaultBook = await db.cashBooks.get(DEFAULT_BOOK_ID);
  if (defaultBook && LEGACY_DEFAULT_BOOK_NAMES.has(defaultBook.name.trim().toLowerCase())) {
    await db.cashBooks.update(DEFAULT_BOOK_ID, { name: DEFAULT_BOOK_NAME });
  }
}

const DEMO_PURGE_KEY = 'hisaably_demo_purged_v1';

async function purgeLegacyDemoDataOnce(): Promise<void> {
  try {
    if (localStorage.getItem(DEMO_PURGE_KEY) === '1') return;
  } catch {
    return;
  }

  await db.transaction(
    'rw',
    [db.personalTransactions, db.personalBudgets, db.personalGoals, db.personalDebts, db.accounts, db.businesses],
    async () => {
      await Promise.all([
        db.personalTransactions.bulkDelete([
          'ptx_1',
          'ptx_2',
          'ptx_3',
          'ptx_4',
          'ptx_5',
          'ptx_6',
          'ptx_7',
          'ptx_8',
        ]),
        db.personalBudgets.bulkDelete(['pbd_1', 'pbd_2', 'pbd_3', 'pbd_4', 'pbd_5']),
        db.personalGoals.bulkDelete(['pgl_1', 'pgl_2']),
        db.personalDebts.bulkDelete(['pdb_1', 'pdb_2']),
      ]);

      const demoOpeningBalances: Record<string, number> = {
        acc_cash: 120000,
        acc_evc: 65000,
        acc_bank: 320000,
      };
      for (const [accId, demoBal] of Object.entries(demoOpeningBalances)) {
        const acc = await db.accounts.get(accId);
        if (acc && acc.openingBalance === demoBal) {
          await db.accounts.update(accId, { openingBalance: 0 });
        }
      }

      const allBiz = await db.businesses.toArray();
      await Promise.all(allBiz.map((b) => db.businesses.update(b.id, { currency: 'USD' })));
    }
  );

  try {
    localStorage.setItem(DEMO_PURGE_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export async function ensurePersonalSeeded(): Promise<void> {
  await ensureDefaultCashBook();
  await purgeLegacyDemoDataOnce();
}
