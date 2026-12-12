import {
  Award,
  Baby,
  BookOpen,
  Briefcase,
  Building2,
  Car,
  Coffee,
  Coins,
  CreditCard,
  Droplets,
  Dumbbell,
  Film,
  Gift,
  GraduationCap,
  HandHeart,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  Music,
  Phone,
  Pill,
  Plane,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  PERSONAL_EXPENSE_CATEGORIES,
  PERSONAL_INCOME_CATEGORIES,
} from './seedPersonal';

export type CategoryKind = 'income' | 'expense';

export interface CustomCategory {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  createdAt: string;
}

export interface BuiltInIconOption {
  key: string;
  label: string;
  Icon: LucideIcon;
}

export const CATEGORY_ICON_OPTIONS: BuiltInIconOption[] = [
  { key: 'utensils', label: 'Food', Icon: Utensils },
  { key: 'coffee', label: 'Coffee', Icon: Coffee },
  { key: 'shopping-cart', label: 'Groceries', Icon: ShoppingCart },
  { key: 'shopping-bag', label: 'Shopping', Icon: ShoppingBag },
  { key: 'home', label: 'Home', Icon: Home },
  { key: 'zap', label: 'Electric', Icon: Zap },
  { key: 'droplets', label: 'Water', Icon: Droplets },
  { key: 'wifi', label: 'Internet', Icon: Wifi },
  { key: 'phone', label: 'Phone', Icon: Phone },
  { key: 'smartphone', label: 'Mobile', Icon: Smartphone },
  { key: 'car', label: 'Transport', Icon: Car },
  { key: 'plane', label: 'Travel', Icon: Plane },
  { key: 'heart-pulse', label: 'Health', Icon: HeartPulse },
  { key: 'pill', label: 'Pharmacy', Icon: Pill },
  { key: 'graduation-cap', label: 'Education', Icon: GraduationCap },
  { key: 'book-open', label: 'Books', Icon: BookOpen },
  { key: 'briefcase', label: 'Work', Icon: Briefcase },
  { key: 'laptop', label: 'Freelance', Icon: Laptop },
  { key: 'building', label: 'Business', Icon: Building2 },
  { key: 'landmark', label: 'Bank', Icon: Landmark },
  { key: 'credit-card', label: 'Card', Icon: CreditCard },
  { key: 'wallet', label: 'Wallet', Icon: Wallet },
  { key: 'coins', label: 'Coins', Icon: Coins },
  { key: 'trending-up', label: 'Growth', Icon: TrendingUp },
  { key: 'award', label: 'Bonus', Icon: Award },
  { key: 'gift', label: 'Gift', Icon: Gift },
  { key: 'hand-heart', label: 'Charity', Icon: HandHeart },
  { key: 'baby', label: 'Family', Icon: Baby },
  { key: 'shirt', label: 'Clothing', Icon: Shirt },
  { key: 'film', label: 'Movies', Icon: Film },
  { key: 'music', label: 'Music', Icon: Music },
  { key: 'dumbbell', label: 'Fitness', Icon: Dumbbell },
  { key: 'wrench', label: 'Repair', Icon: Wrench },
  { key: 'sparkles', label: 'Other', Icon: Sparkles },
  { key: 'tag', label: 'Tag', Icon: Tag },
];

const ICON_MAP = new Map<string, LucideIcon>(
  CATEGORY_ICON_OPTIONS.map((o) => [o.key, o.Icon])
);

const STORAGE_KEY = 'hisaably_custom_categories_v1';
export const CATEGORIES_CHANGED_EVENT = 'hisaably:categories-changed';

export function getBuiltInIconByKey(key?: string): LucideIcon | null {
  if (!key) return null;
  return ICON_MAP.get(key) || null;
}

export function listCustomCategories(kind?: CategoryKind): CustomCategory[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const items = parsed as CustomCategory[];
    return kind ? items.filter((c) => c.kind === kind) : items;
  } catch {
    return [];
  }
}

function saveCustomCategories(items: CustomCategory[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event(CATEGORIES_CHANGED_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function addCustomCategory(input: {
  name: string;
  kind: CategoryKind;
  icon: string;
}): { ok: boolean; error?: string; category?: CustomCategory } {
  const cleanName = input.name.trim();
  if (!cleanName) {
    return { ok: false, error: 'Please enter a category name.' };
  }
  const existingAll =
    input.kind === 'income' ? getAllIncomeCategories() : getAllExpenseCategories();
  if (existingAll.some((c) => c.toLowerCase() === cleanName.toLowerCase())) {
    return { ok: false, error: `"${cleanName}" already exists.` };
  }
  const entry: CustomCategory = {
    id: `cat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    kind: input.kind,
    icon: ICON_MAP.has(input.icon) ? input.icon : 'tag',
    createdAt: new Date().toISOString(),
  };
  saveCustomCategories([...listCustomCategories(), entry]);
  return { ok: true, category: entry };
}

export function deleteCustomCategory(id: string): void {
  saveCustomCategories(listCustomCategories().filter((c) => c.id !== id));
}

export function getCustomCategoryIconKey(categoryName: string): string | null {
  const lower = categoryName.trim().toLowerCase();
  const match = listCustomCategories().find((c) => c.name.trim().toLowerCase() === lower);
  return match ? match.icon : null;
}

export function getAllIncomeCategories(): string[] {
  const custom = listCustomCategories('income').map((c) => c.name);
  return [...new Set([...PERSONAL_INCOME_CATEGORIES, ...custom])];
}

export function getAllExpenseCategories(): string[] {
  const custom = listCustomCategories('expense').map((c) => c.name);
  return [...new Set([...PERSONAL_EXPENSE_CATEGORIES, ...custom])];
}
