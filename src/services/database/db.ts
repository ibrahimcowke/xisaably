import Dexie, { type Table } from 'dexie';
import type {
  Account,
  AuditLogEntry,
  Business,
  CashBook,
  CheckRecord,
  Customer,
  JournalEntry,
  PersonalBudget,
  PersonalDebt,
  PersonalGoal,
  PersonalTransaction,
  Product,
  StockMovement,
  SyncQueueItem,
  Transaction,
  User,
  Vendor,
} from '../../types/domain';

export class HisaablyDatabase extends Dexie {
  users!: Table<User, string>;
  businesses!: Table<Business, string>;
  accounts!: Table<Account, string>;
  products!: Table<Product, string>;
  stockMovements!: Table<StockMovement, string>;
  customers!: Table<Customer, string>;
  vendors!: Table<Vendor, string>;
  transactions!: Table<Transaction, string>;
  journalEntries!: Table<JournalEntry, string>;
  auditLogs!: Table<AuditLogEntry, string>;
  syncQueue!: Table<SyncQueueItem, string>;
  checks!: Table<CheckRecord, string>;
  personalTransactions!: Table<PersonalTransaction, string>;
  personalBudgets!: Table<PersonalBudget, string>;
  personalGoals!: Table<PersonalGoal, string>;
  personalDebts!: Table<PersonalDebt, string>;
  cashBooks!: Table<CashBook, string>;

  constructor() {
    super('HisaablyDB');

    this.version(1).stores({
      users: 'id, &email, role, linkedCustomerId',
      businesses: 'id, ownerId, name',
      accounts: 'id, businessId, type',
      products: 'id, businessId, [businessId+sku], [businessId+category], barcode',
      stockMovements: 'id, businessId, [businessId+productId], [businessId+date], referenceId',
      customers: 'id, businessId, [businessId+code], [businessId+name], phone',
      vendors: 'id, businessId, [businessId+name], phone',
      transactions:
        'id, businessId, [businessId+date], [businessId+type], [businessId+customerId], [businessId+vendorId], referenceNumber, linkedTransactionId, syncStatus',
      journalEntries: 'id, businessId, transactionId, [businessId+date]',
      auditLogs: 'id, businessId, [businessId+createdAt], entityId',
      syncQueue: 'id, businessId, status, createdAt',
    });

    this.version(2).stores({
      checks: 'id, businessId, [businessId+status], [businessId+dueDate], checkNumber',
    });

    this.version(3).stores({
      personalTransactions: 'id, kind, category, accountId, date',
      personalBudgets: 'id, category, month',
      personalGoals: 'id, name',
      personalDebts: 'id, direction, status',
    });

    this.version(4).stores({
      cashBooks: 'id, name, createdAt',
      personalTransactions: 'id, bookId, kind, category, accountId, date',
    });
  }
}

export const db = new HisaablyDatabase();
