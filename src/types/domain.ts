export type CurrencyCode = 'USD' | 'SOS' | 'KES' | 'ETB' | 'EUR' | 'GBP' | 'AED' | 'SAR';

export type LanguageCode = 'en' | 'so' | 'ar';

export type ThemeMode =
  | 'cream'
  | 'light'
  | 'ocean'
  | 'emerald'
  | 'lavender'
  | 'rose'
  | 'sunset'
  | 'dark'
  | 'midnight'
  | 'forest'
  | 'amoled'
  | 'royal';

export type AppFont = 'inter' | 'poppins' | 'manrope' | 'outfit' | 'cairo';

export type UserRole = 'owner' | 'staff' | 'customer' | 'personal';

export type SyncStatus = 'synced' | 'syncing' | 'pending' | 'failed';

export type AccountType =
  | 'cash'
  | 'bank'
  | 'evc_plus'
  | 'jeeb'
  | 'edahab'
  | 'zaad'
  | 'sahal'
  | 'mobile_money'
  | 'savings'
  | 'credit_card'
  | 'other';

export type ChartAccountType =
  | 'Bank'
  | 'Accounts Receivable'
  | 'Other Current Asset'
  | 'Fixed Asset'
  | 'Accounts Payable'
  | 'Other Current Liability'
  | 'Equity'
  | 'Income'
  | 'Cost of Goods Sold'
  | 'Expense';

export type ProductUnit =
  | 'piece'
  | 'box'
  | 'carton'
  | 'bag'
  | 'kg'
  | 'gram'
  | 'liter'
  | 'meter'
  | 'dozen'
  | 'pack'
  | 'custom';

export type StockMovementType =
  | 'opening'
  | 'purchase'
  | 'sale'
  | 'customer_return'
  | 'vendor_return'
  | 'damage'
  | 'adjustment';

export type TransactionType =
  | 'sale'
  | 'customer_payment'
  | 'purchase'
  | 'vendor_payment'
  | 'expense'
  | 'transfer'
  | 'capital_investment'
  | 'owner_withdrawal'
  | 'customer_return'
  | 'vendor_return'
  | 'inventory_adjustment';

export type TransactionStatus =
  | 'draft'
  | 'sent'
  | 'paid'
  | 'partially_paid'
  | 'credit'
  | 'overdue'
  | 'returned'
  | 'partially_returned'
  | 'cancelled';

export type ExpenseCategory =
  | 'rent'
  | 'transport'
  | 'electricity'
  | 'internet'
  | 'salary'
  | 'fuel'
  | 'packaging'
  | 'maintenance'
  | 'marketing'
  | 'taxes'
  | 'other';

export type LedgerAccountCode =
  | 'cash_and_bank'
  | 'accounts_receivable'
  | 'inventory'
  | 'accounts_payable'
  | 'sales_revenue'
  | 'cogs'
  | 'operating_expense'
  | 'owner_capital'
  | 'owner_drawings';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  linkedCustomerId?: string;
  activeBusinessId?: string;
  createdAt: string;
}

export interface Business {
  id: string;
  ownerId: string;
  name: string;
  businessType: string;
  phone: string;
  email?: string;
  address: string;
  currency: CurrencyCode;
  secondaryCurrency?: CurrencyCode;
  exchangeRate?: number; // 1 primary currency = N secondary currency
  valuationMethod: 'weighted_average';
  taxId?: string;
  createdAt: string;
  lastBackupAt?: string;
  lastBackupStatus?: 'success' | 'failed';
}

export interface Account {
  id: string;
  businessId: string;
  accountNumber?: string;
  name: string;
  type: AccountType;
  /** User-defined wallet type label (used when type === 'other'), e.g. "Hawala", "Crypto" */
  customType?: string;
  coaType?: ChartAccountType;
  parentAccountId?: string;
  openingBalance: number; // integer minor units
  isDefault?: boolean;
  createdAt: string;
}

export interface Product {
  id: string;
  businessId: string;
  name: string;
  sku: string;
  barcode?: string;
  category: string;
  unit: ProductUnit;
  customUnit?: string;
  purchaseCost: number; // weighted average cost in minor units
  sellingPrice: number; // minor units
  minStock: number;
  supplierId?: string;
  location?: string;
  batchNumber?: string;
  expiryDate?: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  businessId: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  quantityDelta: number; // positive for in, negative for out
  unitCost: number; // minor units
  totalCost: number; // minor units
  referenceId: string;
  referenceNumber?: string;
  reason: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface Customer {
  id: string;
  businessId: string;
  code: string;
  name: string;
  phone: string;
  address: string;
  email?: string;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface Vendor {
  id: string;
  businessId: string;
  name: string;
  company?: string;
  phone: string;
  address: string;
  openingBalance: number; // minor units (positive = business owes vendor)
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface TransactionLineItem {
  productId: string;
  productName: string;
  unit: string;
  quantity: number;
  unitPrice: number; // selling price or purchase cost in minor units
  unitCost: number; // cost basis in minor units (for COGS on sales)
  total: number; // quantity * unitPrice in minor units
}

export interface Transaction {
  id: string;
  businessId: string;
  type: TransactionType;
  referenceNumber: string; // e.g., INV-1001, PUR-1001, PAY-1001
  date: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  customerId?: string;
  customerName?: string;
  vendorId?: string;
  vendorName?: string;
  accountId?: string;
  accountName?: string;
  toAccountId?: string;
  toAccountName?: string;
  expenseCategory?: ExpenseCategory;
  items?: TransactionLineItem[];
  subtotal: number; // minor units
  discount: number; // minor units
  additionalCosts: number; // minor units
  total: number; // minor units
  paidAmount: number; // minor units
  remainingAmount: number; // minor units
  cogsTotal: number; // minor units (for sales & customer returns)
  status: TransactionStatus;
  linkedTransactionId?: string;
  notes?: string;
  attachmentName?: string;
  recurring?: 'none' | 'weekly' | 'monthly';
  createdBy: string;
  createdAt: string;
  syncStatus: SyncStatus;
}

export interface JournalLine {
  accountCode: LedgerAccountCode;
  debit: number; // minor units
  credit: number; // minor units
}

export interface JournalEntry {
  id: string;
  businessId: string;
  transactionId: string;
  referenceNumber: string;
  date: string;
  description: string;
  lines: JournalLine[];
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  businessId: string;
  userId: string;
  userName: string;
  action: string;
  entityType: string;
  entityId: string;
  referenceNumber?: string;
  previousValue?: string;
  newValue?: string;
  createdAt: string;
}

export interface SyncQueueItem {
  id: string;
  businessId: string;
  entityType: 'transaction' | 'product' | 'customer' | 'vendor' | 'account';
  entityId: string;
  operation: 'create' | 'update';
  status: SyncStatus;
  attempts: number;
  lastError?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type: 'low_stock' | 'customer_overdue' | 'payment_received' | 'vendor_payment_due' | 'backup_completed' | 'sync_failed';
  titleKey: string;
  message: string;
  severity: 'info' | 'warning' | 'danger' | 'success';
  link?: string;
  createdAt: string;
  read: boolean;
}

export type CheckDirection = 'issued' | 'received';
export type CheckStatus = 'pending' | 'cleared' | 'bounced' | 'voided';

export interface CheckRecord {
  id: string;
  businessId: string;
  direction: CheckDirection;
  checkNumber: string;
  partyType: 'customer' | 'vendor' | 'other';
  partyId?: string;
  partyName: string;
  accountId: string;
  accountName: string;
  amount: number; // integer minor units
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  status: CheckStatus;
  linkedTransactionId?: string;
  notes?: string;
  createdAt: string;
}

export type PersonalTxKind = 'income' | 'expense' | 'transfer';

export interface CashBook {
  id: string;
  name: string;
  description?: string;
  color?: string;
  isDefault?: boolean;
  createdAt: string;
}

export interface PersonalTransaction {
  id: string;
  bookId?: string;
  kind: PersonalTxKind;
  title: string;
  category: string;
  amount: number; // integer minor units
  accountId: string;
  accountName: string;
  toAccountId?: string;
  toAccountName?: string;
  date: string; // YYYY-MM-DD
  recurring: 'none' | 'weekly' | 'monthly';
  notes?: string;
  createdAt: string;
}

export interface PersonalBudget {
  id: string;
  category: string;
  monthlyLimit: number; // integer minor units
  month: string; // YYYY-MM
}

export interface PersonalGoal {
  id: string;
  name: string;
  targetAmount: number; // integer minor units
  savedAmount: number; // integer minor units
  deadline?: string; // YYYY-MM-DD
  createdAt: string;
}

export interface PersonalDebt {
  id: string;
  direction: 'lent' | 'borrowed';
  personName: string;
  phone?: string;
  amount: number; // integer minor units
  paidAmount: number; // integer minor units
  dueDate?: string;
  notes?: string;
  status: 'open' | 'settled';
  createdAt: string;
}
