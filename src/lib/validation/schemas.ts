import { z } from 'zod';

export const customerSchema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  phone: z.string().trim().min(4, 'Phone number is required'),
  address: z.string().trim().optional().default(''),
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
});

export const vendorSchema = z.object({
  name: z.string().trim().min(2, 'Vendor name is required'),
  company: z.string().trim().optional().default(''),
  phone: z.string().trim().min(4, 'Phone number is required'),
  address: z.string().trim().optional().default(''),
  openingBalance: z.number().min(0).default(0),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required'),
  sku: z.string().trim().min(1, 'SKU is required'),
  barcode: z.string().trim().optional().default(''),
  category: z.string().trim().min(1, 'Category is required'),
  unit: z.enum([
    'piece',
    'box',
    'carton',
    'bag',
    'kg',
    'gram',
    'liter',
    'meter',
    'dozen',
    'pack',
    'custom',
  ]),
  customUnit: z.string().trim().optional().default(''),
  purchaseCost: z.number().min(0),
  sellingPrice: z.number().min(0),
  openingStock: z.number().min(0).default(0),
  minStock: z.number().min(0).default(5),
  supplierId: z.string().optional().default(''),
  location: z.string().trim().optional().default(''),
});

export const expenseSchema = z.object({
  date: z.string().min(10),
  category: z.enum([
    'rent',
    'transport',
    'electricity',
    'internet',
    'salary',
    'fuel',
    'packaging',
    'maintenance',
    'marketing',
    'taxes',
    'other',
  ]),
  description: z.string().trim().min(2, 'Description is required'),
  amount: z.number().positive('Amount must be greater than 0'),
  accountId: z.string().min(1, 'Payment account is required'),
  notes: z.string().optional().default(''),
});

export const transferSchema = z.object({
  date: z.string().min(10),
  fromAccountId: z.string().min(1),
  toAccountId: z.string().min(1),
  amount: z.number().positive('Amount must be greater than 0'),
  notes: z.string().optional().default(''),
}).refine((data) => data.fromAccountId !== data.toAccountId, {
  message: 'Source and destination accounts must be different',
  path: ['toAccountId'],
});

export const businessSchema = z.object({
  name: z.string().trim().min(2, 'Business name is required'),
  businessType: z.string().trim().min(2, 'Business type is required'),
  phone: z.string().trim().min(4, 'Phone number is required'),
  address: z.string().trim().min(2, 'Address is required'),
  currency: z.enum(['USD', 'SOS', 'EUR', 'GBP', 'AED', 'SAR']),
});
