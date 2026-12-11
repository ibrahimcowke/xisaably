import type { Account, AccountType } from '../../types/domain';

export interface WalletTypeOption {
  value: AccountType;
  label: string;
}

export const BUILT_IN_WALLET_TYPES: WalletTypeOption[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'evc_plus', label: 'EVC Plus' },
  { value: 'jeeb', label: 'JEEB' },
  { value: 'edahab', label: 'eDahab' },
  { value: 'zaad', label: 'Zaad' },
  { value: 'sahal', label: 'Sahal' },
  { value: 'mobile_money', label: 'Mobile Money' },
  { value: 'bank', label: 'Bank' },
  { value: 'savings', label: 'Savings' },
  { value: 'credit_card', label: 'Credit Card' },
];

const BUILT_IN_VALUES = new Set<string>([...BUILT_IN_WALLET_TYPES.map((t) => t.value), 'other']);

export function isBuiltInWalletType(value: unknown): value is AccountType {
  return typeof value === 'string' && BUILT_IN_VALUES.has(value);
}

const MOBILE_WALLET_TYPES = new Set<AccountType>(['evc_plus', 'jeeb', 'edahab', 'zaad', 'sahal', 'mobile_money']);

export function isMobileWalletType(type: AccountType): boolean {
  return MOBILE_WALLET_TYPES.has(type);
}

export function walletTypeLabel(acc: Pick<Account, 'type' | 'customType'>): string {
  if (acc.customType && acc.customType.trim()) return acc.customType.trim();
  const found = BUILT_IN_WALLET_TYPES.find((t) => t.value === acc.type);
  return found ? found.label : 'Other';
}

const CUSTOM_TYPES_KEY = 'hisaably_custom_wallet_types_v1';

/** Custom types saved locally plus any custom types already used by synced wallets. */
export function listCustomWalletTypes(accounts: Account[] = []): string[] {
  let saved: string[] = [];
  try {
    const raw = localStorage.getItem(CUSTOM_TYPES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) saved = parsed.filter((v): v is string => typeof v === 'string');
  } catch {
    saved = [];
  }
  const fromAccounts = accounts.map((a) => a.customType?.trim() || '').filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const label of [...saved, ...fromAccounts]) {
    const key = label.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(label);
    }
  }
  return out;
}

export function saveCustomWalletType(label: string): void {
  const clean = label.trim();
  if (!clean) return;
  const current = listCustomWalletTypes();
  if (current.some((c) => c.toLowerCase() === clean.toLowerCase())) return;
  try {
    localStorage.setItem(CUSTOM_TYPES_KEY, JSON.stringify([...current, clean]));
  } catch {
    // ignore storage errors
  }
}

export function removeCustomWalletType(label: string): void {
  const current = listCustomWalletTypes().filter((c) => c.toLowerCase() !== label.trim().toLowerCase());
  try {
    localStorage.setItem(CUSTOM_TYPES_KEY, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }
}
