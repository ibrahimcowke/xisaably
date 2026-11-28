import { toISODate } from '../../lib/formatting/date';
import { toMinorUnits } from '../../lib/formatting/money';
import type { Account, Business, Customer, Product, User, Vendor } from '../../types/domain';
import { db } from './db';
import {
  createPurchaseTransaction,
  createSaleTransaction,
  recordCapitalMovement,
  recordCustomerPayment,
  recordExpense,
  recordStockAdjustment,
  recordTransfer,
  recordVendorPayment,
  uid,
} from './engine';

export function hashPasswordSimple(password: string): string {
  // Deterministic lightweight client hash for local-first auth
  let hash = 2166136261;
  for (let i = 0; i < password.length; i++) {
    hash ^= password.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `h_${(hash >>> 0).toString(16)}`;
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toISODate(d);
}

export async function ensureSeeded(): Promise<void> {
  const userCount = await db.users.count();
  if (userCount > 0) return;

  const ownerId = 'usr_owner_1';
  const customerUserId = 'usr_cust_1';
  const bizId = 'biz_baraka_1';
  const custAhmedId = 'cust_ahmed';

  const ownerUser: User = {
    id: ownerId,
    name: 'Abdirahman Warsame',
    email: 'owner@hisaably.com',
    passwordHash: hashPasswordSimple('demo1234'),
    role: 'owner',
    activeBusinessId: bizId,
    createdAt: new Date().toISOString(),
  };

  const customerUser: User = {
    id: customerUserId,
    name: 'Ahmed Ali',
    email: 'ahmed@hisaably.com',
    passwordHash: hashPasswordSimple('demo1234'),
    role: 'customer',
    linkedCustomerId: custAhmedId,
    activeBusinessId: bizId,
    createdAt: new Date().toISOString(),
  };

  const business: Business = {
    id: bizId,
    ownerId,
    name: 'Baraka General Trading',
    businessType: 'Wholesale & Retail',
    phone: '+252 61 555 0140',
    email: 'sales@barakatrading.so',
    address: 'Bakara Market, Mogadishu',
    currency: 'USD',
    valuationMethod: 'weighted_average',
    createdAt: new Date().toISOString(),
    lastBackupAt: new Date().toISOString(),
    lastBackupStatus: 'success',
  };

  const accounts: Account[] = [
    {
      id: 'acc_cash',
      businessId: bizId,
      name: 'Main Cash Register',
      type: 'cash',
      openingBalance: toMinorUnits(1200),
      isDefault: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'acc_evc',
      businessId: bizId,
      name: 'EVC Plus',
      type: 'evc_plus',
      openingBalance: toMinorUnits(600),
      createdAt: new Date().toISOString(),
    },
    {
      id: 'acc_bank',
      businessId: bizId,
      name: 'Salaam Somali Bank',
      type: 'bank',
      openingBalance: toMinorUnits(1500),
      createdAt: new Date().toISOString(),
    },
  ];

  const vendors: Vendor[] = [
    {
      id: 'ven_abc',
      businessId: bizId,
      name: 'ABC Supplier',
      company: 'ABC Import & Export Ltd',
      phone: '+252 61 555 8810',
      address: 'Port Road, Mogadishu',
      openingBalance: 0,
      status: 'active',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'ven_somali',
      businessId: bizId,
      name: 'Somali Foods Co.',
      company: 'Somali Foods Distribution',
      phone: '+252 61 555 2290',
      address: 'KM4, Mogadishu',
      openingBalance: 0,
      status: 'active',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'ven_local',
      businessId: bizId,
      name: 'Local Market Wholesale',
      company: 'Local Market',
      phone: '+252 61 555 3340',
      address: 'Suuq Bacaad',
      openingBalance: 0,
      status: 'active',
      createdAt: new Date().toISOString(),
    },
  ];

  const customers: Customer[] = [
    {
      id: custAhmedId,
      businessId: bizId,
      code: 'CUS-1001',
      name: 'Ahmed Ali',
      phone: '+252 61 512 4401',
      address: 'Hodan District, Mogadishu',
      email: 'ahmed@hisaably.com',
      status: 'active',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'cust_mohamed',
      businessId: bizId,
      code: 'CUS-1002',
      name: 'Mohamed Hassan',
      phone: '+252 61 523 8821',
      address: 'Waberi, Mogadishu',
      status: 'active',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'cust_asha',
      businessId: bizId,
      code: 'CUS-1003',
      name: 'Asha Farah',
      phone: '+252 61 544 1092',
      address: 'Yaqshid, Mogadishu',
      status: 'active',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'cust_yusuf',
      businessId: bizId,
      code: 'CUS-1004',
      name: 'Yusuf Omar',
      phone: '+252 61 599 7731',
      address: 'Hammar Weyne',
      status: 'active',
      createdAt: new Date().toISOString(),
    },
  ];

  const products: Product[] = [
    {
      id: 'prod_rice',
      businessId: bizId,
      name: 'Basmati Rice 50kg',
      sku: 'RICE-50',
      barcode: '629104150011',
      category: 'Grains & Staples',
      unit: 'bag',
      purchaseCost: toMinorUnits(25),
      sellingPrice: toMinorUnits(32),
      minStock: 20,
      supplierId: 'ven_abc',
      location: 'Aisle A1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod_sugar',
      businessId: bizId,
      name: 'White Sugar 25kg',
      sku: 'SUG-25',
      barcode: '629104150028',
      category: 'Grains & Staples',
      unit: 'bag',
      purchaseCost: toMinorUnits(18),
      sellingPrice: toMinorUnits(24),
      minStock: 15,
      supplierId: 'ven_somali',
      location: 'Aisle A2',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod_oil',
      businessId: bizId,
      name: 'Cooking Oil 20L',
      sku: 'OIL-20L',
      barcode: '629104150035',
      category: 'Oils & Fats',
      unit: 'carton',
      purchaseCost: toMinorUnits(28),
      sellingPrice: toMinorUnits(36),
      minStock: 12,
      supplierId: 'ven_abc',
      location: 'Aisle B1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod_flour',
      businessId: bizId,
      name: 'Wheat Flour 50kg',
      sku: 'FLR-50',
      barcode: '629104150042',
      category: 'Grains & Staples',
      unit: 'bag',
      purchaseCost: toMinorUnits(22),
      sellingPrice: toMinorUnits(29),
      minStock: 15,
      supplierId: 'ven_somali',
      location: 'Aisle A3',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'prod_pasta',
      businessId: bizId,
      name: 'Spaghetti Carton (20×500g)',
      sku: 'PST-20',
      barcode: '629104150059',
      category: 'Dry Goods',
      unit: 'carton',
      purchaseCost: toMinorUnits(11),
      sellingPrice: toMinorUnits(15),
      minStock: 10,
      supplierId: 'ven_local',
      location: 'Aisle C1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  await db.users.bulkAdd([ownerUser, customerUser]);
  await db.businesses.add(business);
  await db.accounts.bulkAdd(accounts);
  await db.vendors.bulkAdd(vendors);
  await db.customers.bulkAdd(customers);
  await db.products.bulkAdd(products);

  const actor = { id: ownerId, name: ownerUser.name };

  // Opening Stock Movements
  await recordStockAdjustment({
    businessId: bizId,
    date: daysAgo(35),
    product: products[0],
    movementType: 'opening',
    quantityDelta: 45,
    reason: 'Opening inventory',
    user: actor,
  });
  await recordStockAdjustment({
    businessId: bizId,
    date: daysAgo(35),
    product: products[1],
    movementType: 'opening',
    quantityDelta: 60,
    reason: 'Opening inventory',
    user: actor,
  });
  await recordStockAdjustment({
    businessId: bizId,
    date: daysAgo(35),
    product: products[2],
    movementType: 'opening',
    quantityDelta: 35,
    reason: 'Opening inventory',
    user: actor,
  });
  await recordStockAdjustment({
    businessId: bizId,
    date: daysAgo(35),
    product: products[3],
    movementType: 'opening',
    quantityDelta: 40,
    reason: 'Opening inventory',
    user: actor,
  });
  await recordStockAdjustment({
    businessId: bizId,
    date: daysAgo(35),
    product: products[4],
    movementType: 'opening',
    quantityDelta: 55,
    reason: 'Opening inventory',
    user: actor,
  });

  // Capital Investment
  await recordCapitalMovement({
    businessId: bizId,
    date: daysAgo(34),
    kind: 'capital_investment',
    amount: toMinorUnits(5000),
    accountId: 'acc_bank',
    accountName: 'Salaam Somali Bank',
    notes: 'Initial business capital',
    user: actor,
  });

  // Purchases from Vendors
  await createPurchaseTransaction({
    businessId: bizId,
    date: daysAgo(25),
    vendorId: 'ven_abc',
    vendorName: 'ABC Supplier',
    items: [
      { productId: 'prod_rice', quantity: 20, unitCost: toMinorUnits(25) },
      { productId: 'prod_oil', quantity: 15, unitCost: toMinorUnits(28) },
    ],
    additionalCosts: toMinorUnits(30),
    paidAmount: toMinorUnits(450),
    accountId: 'acc_bank',
    accountName: 'Salaam Somali Bank',
    notes: 'Monthly rice & oil restock',
    user: actor,
  });

  await createPurchaseTransaction({
    businessId: bizId,
    date: daysAgo(14),
    vendorId: 'ven_somali',
    vendorName: 'Somali Foods Co.',
    items: [
      { productId: 'prod_sugar', quantity: 25, unitCost: toMinorUnits(18) },
      { productId: 'prod_flour', quantity: 10, unitCost: toMinorUnits(22) },
    ],
    additionalCosts: 0,
    paidAmount: toMinorUnits(320),
    accountId: 'acc_cash',
    accountName: 'Main Cash Register',
    user: actor,
  });

  // Sales (including Ahmed Ali's linked transactions)
  await createSaleTransaction({
    businessId: bizId,
    date: daysAgo(20),
    customerId: custAhmedId,
    customerName: 'Ahmed Ali',
    items: [
      { productId: 'prod_rice', quantity: 10, unitPrice: toMinorUnits(32) },
      { productId: 'prod_sugar', quantity: 5, unitPrice: toMinorUnits(24) },
    ],
    discount: 0,
    paidAmount: toMinorUnits(300),
    accountId: 'acc_cash',
    accountName: 'Main Cash Register',
    notes: 'Wholesale order #1',
    user: actor,
  });

  await createSaleTransaction({
    businessId: bizId,
    date: daysAgo(12),
    customerId: 'cust_mohamed',
    customerName: 'Mohamed Hassan',
    items: [
      { productId: 'prod_oil', quantity: 10, unitPrice: toMinorUnits(36) },
      { productId: 'prod_pasta', quantity: 8, unitPrice: toMinorUnits(15) },
    ],
    discount: toMinorUnits(10),
    paidAmount: toMinorUnits(260),
    accountId: 'acc_evc',
    accountName: 'EVC Plus',
    user: actor,
  });

  await createSaleTransaction({
    businessId: bizId,
    date: daysAgo(6),
    customerId: 'cust_asha',
    customerName: 'Asha Farah',
    items: [{ productId: 'prod_flour', quantity: 12, unitPrice: toMinorUnits(29) }],
    discount: 0,
    paidAmount: toMinorUnits(228),
    accountId: 'acc_evc',
    accountName: 'EVC Plus',
    user: actor,
  });

  // Today's sales (make Rice drop low so low-stock alert triggers naturally!)
  await createSaleTransaction({
    businessId: bizId,
    date: daysAgo(0),
    customerId: custAhmedId,
    customerName: 'Ahmed Ali',
    items: [
      { productId: 'prod_rice', quantity: 40, unitPrice: toMinorUnits(32) },
      { productId: 'prod_oil', quantity: 5, unitPrice: toMinorUnits(36) },
    ],
    discount: toMinorUnits(20),
    paidAmount: toMinorUnits(1230),
    accountId: 'acc_evc',
    accountName: 'EVC Plus',
    notes: 'Bulk order — Rice + Oil',
    user: actor,
  });

  await createSaleTransaction({
    businessId: bizId,
    date: daysAgo(0),
    customerId: 'cust_yusuf',
    customerName: 'Yusuf Omar',
    items: [{ productId: 'prod_pasta', quantity: 10, unitPrice: toMinorUnits(15) }],
    discount: 0,
    paidAmount: toMinorUnits(150),
    accountId: 'acc_cash',
    accountName: 'Main Cash Register',
    user: actor,
  });

  // Customer Payment
  await recordCustomerPayment({
    businessId: bizId,
    date: daysAgo(3),
    customerId: custAhmedId,
    customerName: 'Ahmed Ali',
    amount: toMinorUnits(100),
    accountId: 'acc_evc',
    accountName: 'EVC Plus',
    notes: 'Partial settlement via EVC Plus',
    user: actor,
  });

  // Vendor Payment
  await recordVendorPayment({
    businessId: bizId,
    date: daysAgo(4),
    vendorId: 'ven_abc',
    vendorName: 'ABC Supplier',
    amount: toMinorUnits(200),
    accountId: 'acc_bank',
    accountName: 'Salaam Somali Bank',
    notes: 'Installment payment',
    user: actor,
  });

  // Expenses
  await recordExpense({
    businessId: bizId,
    date: daysAgo(5),
    category: 'rent',
    description: 'Shop & Warehouse Rent',
    amount: toMinorUnits(250),
    accountId: 'acc_bank',
    accountName: 'Salaam Somali Bank',
    user: actor,
  });

  await recordExpense({
    businessId: bizId,
    date: daysAgo(0),
    category: 'transport',
    description: 'Delivery van fuel & port transport',
    amount: toMinorUnits(45),
    accountId: 'acc_cash',
    accountName: 'Main Cash Register',
    user: actor,
  });

  // Internal Transfer (Cash -> EVC Plus)
  await recordTransfer({
    businessId: bizId,
    date: daysAgo(1),
    fromAccountId: 'acc_cash',
    fromAccountName: 'Main Cash Register',
    toAccountId: 'acc_evc',
    toAccountName: 'EVC Plus',
    amount: toMinorUnits(200),
    notes: 'Deposit cash to EVC Plus',
    user: actor,
  });

  // Owner Withdrawal
  await recordCapitalMovement({
    businessId: bizId,
    date: daysAgo(2),
    kind: 'owner_withdrawal',
    amount: toMinorUnits(300),
    accountId: 'acc_cash',
    accountName: 'Main Cash Register',
    notes: 'Monthly owner draw',
    user: actor,
  });

  // Ensure syncQueue items are marked synced for initial seed
  const queueItems = await db.syncQueue.toArray();
  for (const q of queueItems) {
    await db.syncQueue.update(q.id, { status: 'synced' });
  }
  const allTxs = await db.transactions.toArray();
  for (const t of allTxs) {
    if (t.syncStatus !== 'synced') {
      await db.transactions.update(t.id, { syncStatus: 'synced' });
    }
  }
  void uid;
}
