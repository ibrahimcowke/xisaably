import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Baby,
  BellRing,
  BookOpen,
  Briefcase,
  Building2,
  Car,
  Check,
  ChevronDown,
  Cloud,
  Coffee,
  Coins,
  Copy,
  CreditCard,
  Download,
  Droplets,
  Dumbbell,
  FileSpreadsheet,
  Film,
  Gift,
  GraduationCap,
  HandHeart,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  Lock,
  LogIn,
  LogOut,
  PartyPopper,
  Pencil,
  Phone,
  PiggyBank,
  Pill,
  Plane,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  Users,
  Utensils,
  Wallet,
  X,
  Wifi,
  Wrench,
  Zap,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { FONT_OPTIONS, THEME_OPTIONS, useTheme } from '../../app/providers/ThemeProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import { DonutChart } from '../../components/charts/DonutChart';
import { TrendChart } from '../../components/charts/TrendChart';
import { CustomCategoriesCard } from '../../components/settings/CustomCategoriesCard';
import {
  CATEGORIES_CHANGED_EVENT,
  getAllExpenseCategories,
  getAllIncomeCategories,
  getBuiltInIconByKey,
  getCustomCategoryIconKey,
} from '../../services/database/customCategories';
import {
  getDailyReminderSettings,
  notifyStatusBarOnce,
  saveDailyReminderSettings,
  syncDailyReminderSchedule,
  triggerTestReminderNotification,
  type DailyReminderSettings,
} from '../../services/reminders/dailyReminder';
import { clearAppPin, hasAppPin, lockAppNow, setAppPin } from '../../components/security/AppLockGate';
import { SignOutWarningDialog } from '../../components/security/SignOutWarningDialog';
import { ProfileAvatar } from '../../components/ui/ProfileAvatar';
import {
  Button,
  Dialog,
  FinancialCard,
  PageHeader,
  SearchBar,
} from '../../components/ui/Primitives';
import { formatDisplayDate, getPresetDateRange, toISODate, type DateRangePreset } from '../../lib/formatting/date';
import { formatMoney, fromMinorUnits, toMinorUnits } from '../../lib/formatting/money';
import { db } from '../../services/database/db';
import { uid } from '../../services/database/engine';
import {
  clearRecycleBin,
  listRecycleBin,
  moveToRecycleBin,
  removeFromRecycleBin,
  type RecycleBinItem,
} from '../../services/database/recycleBin';
import {
  DEFAULT_BOOK_ID,
  ensureDefaultCashBook,
  PERSONAL_EXPENSE_CATEGORIES,
  PERSONAL_INCOME_CATEGORIES,
} from '../../services/database/seedPersonal';
import { exportToCSV, exportToExcel, downloadFile, shareDocument, triggerPrintPDF } from '../../services/exports/exportService';
import { usePwaInstall } from '../../services/pwa/pwa';
import {
  BUILT_IN_WALLET_TYPES,
  listCustomWalletTypes,
  removeCustomWalletType,
  saveCustomWalletType,
  walletTypeLabel,
} from '../../lib/accounting/walletTypes';
import { WalletSyncSettingsCard } from '../../walletSync/WalletSyncSettingsCard';
import type {
  Account,
  AccountType,
  CashBook,
  CurrencyCode,
  LanguageCode,
  PersonalBudget,
  PersonalDebt,
  PersonalGoal,
  PersonalTransaction,
  PersonalTxKind,
} from '../../types/domain';

const SPEND_COLORS = ['#EF4444', '#F97316', '#F59E0B', '#EC4899', '#8B5CF6', '#0EA5E9'];

function CategoryIcon({ category, className = 'w-4 h-4' }: { category: string; className?: string }) {
  const customIconKey = getCustomCategoryIconKey(category);
  const CustomIcon = customIconKey ? getBuiltInIconByKey(customIconKey) : null;
  if (CustomIcon) {
    return <CustomIcon className={className} />;
  }
  switch (category) {
    case 'Salary':
      return <Briefcase className={className} />;
    case 'Freelance':
      return <Laptop className={className} />;
    case 'Business Draw':
      return <Building2 className={className} />;
    case 'Bonus & Commission':
      return <Award className={className} />;
    case 'Rental':
    case 'Housing & Rent':
      return <Home className={className} />;
    case 'Investment':
      return <TrendingUp className={className} />;
    case 'Dividends':
      return <Landmark className={className} />;
    case 'Side Hustle':
      return <Sparkles className={className} />;
    case 'Refunds':
      return <RotateCcw className={className} />;
    case 'Gift':
      return <Gift className={className} />;
    case 'Allowance':
      return <Wallet className={className} />;
    case 'Scholarship / Grant':
      return <GraduationCap className={className} />;
    case 'Other Income':
      return <Coins className={className} />;
    case 'Food & Dining':
      return <Utensils className={className} />;
    case 'Coffee & Tea':
      return <Coffee className={className} />;
    case 'Groceries':
      return <ShoppingCart className={className} />;
    case 'Utilities':
      return <Zap className={className} />;
    case 'Water & Gas':
      return <Droplets className={className} />;
    case 'Internet & Phone':
      return <Wifi className={className} />;
    case 'Mobile Top-Up':
      return <Phone className={className} />;
    case 'Transport & Fuel':
      return <Car className={className} />;
    case 'Flights & Travel':
      return <Plane className={className} />;
    case 'Healthcare':
      return <HeartPulse className={className} />;
    case 'Pharmacy':
      return <Pill className={className} />;
    case 'Insurance':
      return <ShieldCheck className={className} />;
    case 'Education':
      return <GraduationCap className={className} />;
    case 'Books & Courses':
      return <BookOpen className={className} />;
    case 'Family & Support':
      return <Users className={className} />;
    case 'Kids & Baby':
      return <Baby className={className} />;
    case 'Gifts & Occasions':
      return <PartyPopper className={className} />;
    case 'Shopping':
      return <ShoppingBag className={className} />;
    case 'Clothing':
      return <Shirt className={className} />;
    case 'Electronics':
      return <Smartphone className={className} />;
    case 'Subscriptions':
      return <Repeat className={className} />;
    case 'Entertainment':
      return <Film className={className} />;
    case 'Fitness & Gym':
      return <Dumbbell className={className} />;
    case 'Charity / Zakat':
      return <HandHeart className={className} />;
    case 'Taxes & Fees':
      return <Landmark className={className} />;
    case 'Bank Fees':
      return <CreditCard className={className} />;
    case 'Maintenance & Repair':
      return <Wrench className={className} />;
    case 'Transfer':
      return <ArrowLeftRight className={className} />;
    default:
      return <Receipt className={className} />;
  }
}

const CATEGORY_SYNONYMS: Record<string, string[]> = {
  Salary: ['payroll', 'paycheck', 'wage', 'mushaar', 'monthly pay', 'ratib'],
  Freelance: ['consulting', 'contract', 'client', 'design', 'dev', 'project'],
  'Business Draw': ['profit', 'owner', 'draw', 'shop'],
  Rental: ['tenant', 'lease', 'apartment', 'house'],
  'Food & Dining': ['lunch', 'dinner', 'breakfast', 'restaurant', 'pizza', 'burger', 'meal', 'cunto'],
  'Coffee & Tea': ['cafe', 'espresso', 'latte', 'shaah', 'qaxwo'],
  Groceries: ['supermarket', 'market', 'vegetables', 'fruit', 'milk', 'bread', 'suuq'],
  'Housing & Rent': ['rent', 'kiro', 'mortgage', 'home', 'apartment'],
  Utilities: ['electricity', 'power', 'solar', 'bill', 'koronto'],
  'Water & Gas': ['water', 'gas', 'biyo', 'cooking gas'],
  'Internet & Phone': ['wifi', 'fiber', 'data', 'sim', 'hormuud', 'somtel'],
  'Mobile Top-Up': ['airtime', 'recharge', 'evc', 'topup', 'credit'],
  'Transport & Fuel': ['uber', 'taxi', 'bajaj', 'bus', 'fuel', 'petrol', 'diesel', 'baabuur'],
  'Flights & Travel': ['flight', 'ticket', 'hotel', 'airport', 'trip', 'travel'],
  Healthcare: ['doctor', 'hospital', 'clinic', 'dental', 'isbitaal'],
  Pharmacy: ['medicine', 'drug', 'vitamin', 'dawo'],
  Education: ['school', 'tuition', 'university', 'college', 'jaamacad', 'iskool'],
  'Family & Support': ['parents', 'mother', 'father', 'biil', 'support', 'family', 'hooyo'],
  Subscriptions: ['netflix', 'spotify', 'youtube', 'icloud', 'chatgpt', 'saas'],
  'Charity / Zakat': ['zakat', 'sadaqah', 'donation', 'mosque', 'masjid', 'charity'],
  'Taxes & Fees': ['tax', 'gov', 'fee', 'license', 'canshuur'],
  'Bank Fees': ['atm', 'transfer fee', 'commission', 'bank'],
  'Maintenance & Repair': ['repair', 'fix', 'plumber', 'electrician', 'car wash'],
};

function matchesSmartCategory(category: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (category.toLowerCase().includes(q)) return true;
  const syns = CATEGORY_SYNONYMS[category] || [];
  return syns.some((s) => s.includes(q) || q.includes(s));
}

function suggestCategoryFromTitle(title: string, options: string[]): string | null {
  const q = title.trim().toLowerCase();
  if (q.length < 3) return null;
  for (const cat of options) {
    if (cat.toLowerCase().includes(q)) return cat;
    const syns = CATEGORY_SYNONYMS[cat] || [];
    if (syns.some((s) => q.includes(s))) return cat;
  }
  return null;
}

function SearchableCategorySelect({
  value,
  options,
  onChange,
}: {
  value: string;
  options: string[];
  onChange: (cat: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    return options.filter((o) => matchesSmartCategory(o, search));
  }, [options, search]);

  const trimmed = search.trim();
  const canAddCustom =
    trimmed.length >= 2 && !options.some((o) => o.toLowerCase() === trimmed.toLowerCase());

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm flex items-center justify-between gap-2 hover:border-[var(--border-strong)]"
      >
        <span className="flex items-center gap-2.5 truncate">
          <span className="w-6 h-6 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
            <CategoryIcon category={value} className="w-3.5 h-3.5" />
          </span>
          <span className="font-medium truncate">{value}</span>
        </span>
        <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div className="absolute z-30 mt-1.5 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl p-2 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setOpen(false);
                  if (e.key === 'Enter' && filtered.length > 0) {
                    e.preventDefault();
                    onChange(filtered[0]);
                    setOpen(false);
                    setSearch('');
                  }
                }}
                placeholder="Smart search (e.g. uber, lunch, zakat, kiro)..."
                className="w-full h-9 ps-8 pe-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs"
              />
            </div>

            <div className="max-h-56 overflow-y-auto divide-y divide-[var(--border)]/40">
              {filtered.map((cat) => {
                const selected = cat === value;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      onChange(cat);
                      setOpen(false);
                      setSearch('');
                    }}
                    className={`w-full text-start px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-xs transition-colors ${selected
                      ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-semibold'
                      : 'hover:bg-[var(--surface-elevated)] text-[var(--text)]'
                      }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <CategoryIcon category={cat} className="w-4 h-4 shrink-0" />
                      <span className="truncate">{cat}</span>
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}

              {canAddCustom && (
                <button
                  type="button"
                  onClick={() => {
                    onChange(trimmed);
                    setOpen(false);
                    setSearch('');
                  }}
                  className="w-full text-start px-2.5 py-2 rounded-xl flex items-center gap-2 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)]/50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Use custom "{trimmed}"
                </button>
              )}

              {filtered.length === 0 && !canAddCustom && (
                <p className="text-xs text-[var(--text-muted)] text-center py-4">
                  No category found.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function PersonalFinancePage({
  section,
}: {
  section: 'home' | 'transactions' | 'budgets' | 'goals' | 'analytics' | 'settings';
}) {
  const {
    user,
    activeBusiness,
    firebaseUser,
    isFirebaseReady,
    authLoading,
    authError,
    signInWithGoogle,
    signOutGoogle,
    switchGoogleAccount,
    deleteAccountAndData,
    updatePreferences,
    updateUserProfile,
  } = useAuth();
  const { language, setLanguage } = useI18n();
  const { mode, setMode, font, setFont } = useTheme();
  const {
    accounts,
    personalTransactions,
    personalBudgets,
    personalGoals,
    personalDebts,
    cashBooks,
    activeBookId,
    activeBook,
    setActiveBookId,
    createBook,
    renameBook,
    deleteBook,
    cloudSyncStatus,
    lastCloudSyncAt,
    cloudSyncError,
    syncCloudNow,
    pushCloudNow,
    pullCloudNow,
    refresh,
  } = useWorkspace();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { canInstall, isInstalled, isIos, promptInstall } = usePwaInstall();

  const currency = activeBusiness?.currency || 'USD';
  const today = toISODate();
  const thisMonth = today.slice(0, 7);

  // Filters & Modals
  const [preset, setPreset] = useState<DateRangePreset>('all');
  const [customFrom, setCustomFrom] = useState(() => `${today.slice(0, 7)}-01`);
  const [customTo, setCustomTo] = useState(today);
  const [kindFilter, setKindFilter] = useState<'all' | PersonalTxKind>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [walletFilter, setWalletFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [txModalKind, setTxModalKind] = useState<PersonalTxKind | null>(null);
  const [editingTx, setEditingTx] = useState<PersonalTransaction | null>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [debtOpen, setDebtOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<CashBook | null>(null);
  const [bookName, setBookName] = useState('');
  const [bookDesc, setBookDesc] = useState('');
  const [txBookId, setTxBookId] = useState(DEFAULT_BOOK_ID);
  const [backupOpen, setBackupOpen] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastDeletedBinItem, setLastDeletedBinItem] = useState<RecycleBinItem | null>(null);
  const [undoSecondsLeft, setUndoSecondsLeft] = useState<number>(0);
  const [recycleBinOpen, setRecycleBinOpen] = useState(false);
  const [recycleBinItems, setRecycleBinItems] = useState<RecycleBinItem[]>(() => listRecycleBin());
  const [reportPreset, setReportPreset] = useState<'this_week' | 'this_month' | 'last_month' | 'all' | 'custom'>('this_month');
  const [reportCustomFrom, setReportCustomFrom] = useState(() => `${today.slice(0, 7)}-01`);
  const [reportCustomTo, setReportCustomTo] = useState(today);
  const [reportDonutMode, setReportDonutMode] = useState<'expense' | 'income'>('expense');
  const [mobileHomeChart, setMobileHomeChart] = useState<'trend' | 'donut'>('trend');
  const [mobileReportTab, setMobileReportTab] = useState<'overview' | 'categories' | 'wallets'>('overview');
  const [mobileGoalsTab, setMobileGoalsTab] = useState<'goals' | 'ious'>('goals');
  const [txSort, setTxSort] = useState<'newest' | 'oldest' | 'highest'>('newest');
  const [txFiltersOpen, setTxFiltersOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'account' | 'books' | 'wallets' | 'appearance' | 'data'>('account');
  const [fabOpen, setFabOpen] = useState(false);
  const [pinEnabled, setPinEnabled] = useState(() => hasAppPin());
  const [pinInput, setPinInput] = useState('');
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const [privacyPolicyOpen, setPrivacyPolicyOpen] = useState(false);
  const [logoutWarningMode, setLogoutWarningMode] = useState<'signout' | 'switch' | null>(null);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [catVersion, setCatVersion] = useState(0);

  useEffect(() => {
    const onCatChange = () => setCatVersion((v) => v + 1);
    window.addEventListener(CATEGORIES_CHANGED_EVENT, onCatChange);
    return () => window.removeEventListener(CATEGORIES_CHANGED_EVENT, onCatChange);
  }, []);

  const incomeCategories = useMemo(() => {
    void catVersion;
    return getAllIncomeCategories();
  }, [catVersion]);

  const expenseCategories = useMemo(() => {
    void catVersion;
    return getAllExpenseCategories();
  }, [catVersion]);
  const [reminderSettings, setReminderSettings] = useState<DailyReminderSettings>(() =>
    getDailyReminderSettings()
  );
  const [reminderTestMsg, setReminderTestMsg] = useState<string | null>(null);

  useEffect(() => {
    syncDailyReminderSchedule();
  }, []);

  const showToast = (msg: string, deletedBinItem: RecycleBinItem | null = null) => {
    setLastDeletedBinItem(deletedBinItem);
    setToastMsg(msg);
    if (deletedBinItem) {
      setUndoSecondsLeft(3);
      window.setTimeout(() => {
        setToastMsg((prev) => (prev === msg ? null : prev));
        setLastDeletedBinItem((prev) => (prev?.id === deletedBinItem.id ? null : prev));
        setUndoSecondsLeft(0);
      }, 3000);
    } else {
      setUndoSecondsLeft(0);
      window.setTimeout(() => {
        setToastMsg((prev) => (prev === msg ? null : prev));
      }, 3000);
    }
  };

  useEffect(() => {
    if (undoSecondsLeft <= 0) return;
    const timer = window.setTimeout(() => {
      setUndoSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [undoSecondsLeft]);

  const restoreRecycleBinItem = async (item: RecycleBinItem) => {
    if (item.kind === 'transaction') {
      await db.personalTransactions.put(item.data as PersonalTransaction);
    } else if (item.kind === 'budget') {
      await db.personalBudgets.put(item.data as PersonalBudget);
    } else if (item.kind === 'goal') {
      await db.personalGoals.put(item.data as PersonalGoal);
    } else if (item.kind === 'debt') {
      await db.personalDebts.put(item.data as PersonalDebt);
    }
    removeFromRecycleBin(item.id);
    setRecycleBinItems(listRecycleBin());
    await refresh();
  };

  const handleUndoDelete = async () => {
    if (!lastDeletedBinItem) return;
    const toRestore = lastDeletedBinItem;
    setLastDeletedBinItem(null);
    setUndoSecondsLeft(0);
    setToastMsg(null);
    await restoreRecycleBinItem(toRestore);
    showToast(`Restored "${toRestore.label}"`);
  };

  // Profile Settings Form
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profileBusinessName, setProfileBusinessName] = useState(activeBusiness?.name || '');
  const [profilePhone, setProfilePhone] = useState(activeBusiness?.phone || '');
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setProfileName(user?.name || '');
    setProfileBusinessName(activeBusiness?.name || '');
    setProfilePhone(activeBusiness?.phone || '');
  }, [user?.name, activeBusiness?.name, activeBusiness?.phone]);

  // Partial / Full IOU Payment Modal
  const [payingDebt, setPayingDebt] = useState<PersonalDebt | null>(null);
  const [debtPayAmt, setDebtPayAmt] = useState('');
  const [debtPayAccId, setDebtPayAccId] = useState('');

  // Goal Contribution Modal
  const [contributingGoal, setContributingGoal] = useState<PersonalGoal | null>(null);
  const [goalContribAmt, setGoalContribAmt] = useState('');

  // Wallet Form
  const [wName, setWName] = useState('');
  const [wType, setWType] = useState<AccountType>('cash');
  const [wCustomType, setWCustomType] = useState('');
  const [wNewTypeInput, setWNewTypeInput] = useState('');
  const [wOpening, setWOpening] = useState('0');
  const [editingWallet, setEditingWallet] = useState<Account | null>(null);
  const [customWalletTypes, setCustomWalletTypes] = useState<string[]>([]);

  // Transaction Form
  const [txTitle, setTxTitle] = useState('');
  const [txCategory, setTxCategory] = useState('Salary');
  const [txAmount, setTxAmount] = useState('');
  const [txAccountId, setTxAccountId] = useState('');
  const [txToAccountId, setTxToAccountId] = useState('');
  const [txDate, setTxDate] = useState(today);
  const [txRecurring, setTxRecurring] = useState<'none' | 'weekly' | 'monthly'>('none');
  const [txNotes, setTxNotes] = useState('');
  const [txCategoryTouched, setTxCategoryTouched] = useState(false);
  const [txWalletTouched, setTxWalletTouched] = useState(false);
  const [txErrors, setTxErrors] = useState<
    Partial<Record<'title' | 'category' | 'amount' | 'accountId' | 'toAccountId' | 'date', string>>
  >({});

  // Budget Form
  const [bCategory, setBCategory] = useState(PERSONAL_EXPENSE_CATEGORIES[0]);
  const [bLimit, setBLimit] = useState('');

  // Goal Form
  const [gName, setGName] = useState('');
  const [gTarget, setGTarget] = useState('');
  const [gSaved, setGSaved] = useState('0');
  const [gDeadline, setGDeadline] = useState('');

  // Debt Form
  const [dDirection, setDDirection] = useState<'lent' | 'borrowed'>('lent');
  const [dPerson, setDPerson] = useState('');
  const [dPhone, setDPhone] = useState('');
  const [dAmount, setDAmount] = useState('');
  const [dDueDate, setDDueDate] = useState('');

  const range = useMemo(
    () => (preset === 'custom' ? { from: customFrom, to: customTo } : getPresetDateRange(preset)),
    [preset, customFrom, customTo]
  );
  const monthRange = useMemo(() => getPresetDateRange('this_month'), []);

  const scopedTransactions = useMemo(() => {
    if (activeBookId === 'all') return personalTransactions;
    return personalTransactions.filter((tx) => (tx.bookId || DEFAULT_BOOK_ID) === activeBookId);
  }, [personalTransactions, activeBookId]);

  const dueRecurring = useMemo(() => {
    const latestByKey = new Map<string, PersonalTransaction>();
    for (const tx of scopedTransactions) {
      if (tx.recurring === 'none') continue;
      const key = `${tx.bookId || DEFAULT_BOOK_ID}:${tx.kind}:${tx.title}:${tx.category}`;
      const existing = latestByKey.get(key);
      if (!existing || tx.date > existing.date) {
        latestByKey.set(key, tx);
      }
    }
    const todayMs = new Date(`${today}T00:00:00`).getTime();
    const due: PersonalTransaction[] = [];
    for (const tx of latestByKey.values()) {
      const txMs = new Date(`${tx.date}T00:00:00`).getTime();
      const diffDays = Math.floor((todayMs - txMs) / 86_400_000);
      if ((tx.recurring === 'weekly' && diffDays >= 7) || (tx.recurring === 'monthly' && diffDays >= 28)) {
        due.push(tx);
      }
    }
    return due;
  }, [scopedTransactions, today]);

  const postDueRecurring = async (items: PersonalTransaction[]) => {
    if (items.length === 0) return;
    await db.personalTransactions.bulkAdd(
      items.map((tx) => ({
        id: uid('ptx'),
        bookId: tx.bookId || DEFAULT_BOOK_ID,
        kind: tx.kind,
        title: tx.title,
        category: tx.category,
        accountId: tx.accountId,
        accountName: tx.accountName,
        toAccountId: tx.toAccountId,
        toAccountName: tx.toAccountName,
        amount: tx.amount,
        date: today,
        notes: tx.notes,
        recurring: tx.recurring,
        createdAt: new Date().toISOString(),
      }))
    );
    await refresh();
    showToast(
      items.length === 1
        ? `Posted recurring "${items[0].title}" for today`
        : `Posted ${items.length} due recurring entries`
    );
  };

  const bookSummaries = useMemo(() => {
    return cashBooks.map((book) => {
      let cashIn = 0;
      let cashOut = 0;
      let count = 0;
      for (const tx of personalTransactions) {
        if ((tx.bookId || DEFAULT_BOOK_ID) !== book.id) continue;
        count += 1;
        if (tx.kind === 'income') cashIn += tx.amount;
        else if (tx.kind === 'expense') cashOut += tx.amount;
      }
      return { book, cashIn, cashOut, balance: cashIn - cashOut, count };
    });
  }, [cashBooks, personalTransactions]);

  const summary = useMemo(() => {
    const prevRange = getPresetDateRange('last_month');
    let monthIncome = 0;
    let monthExpense = 0;
    let prevMonthIncome = 0;
    let prevMonthExpense = 0;
    let totalIncome = 0;
    let totalExpense = 0;

    const expenseByCat = new Map<string, number>();
    const incomeByCat = new Map<string, number>();

    for (const tx of scopedTransactions) {
      if (tx.kind === 'income') {
        totalIncome += tx.amount;
        if (tx.date >= monthRange.from && tx.date <= monthRange.to) {
          monthIncome += tx.amount;
          incomeByCat.set(tx.category, (incomeByCat.get(tx.category) || 0) + tx.amount);
        } else if (tx.date >= prevRange.from && tx.date <= prevRange.to) {
          prevMonthIncome += tx.amount;
        }
      } else if (tx.kind === 'expense') {
        totalExpense += tx.amount;
        if (tx.date >= monthRange.from && tx.date <= monthRange.to) {
          monthExpense += tx.amount;
          expenseByCat.set(tx.category, (expenseByCat.get(tx.category) || 0) + tx.amount);
        } else if (tx.date >= prevRange.from && tx.date <= prevRange.to) {
          prevMonthExpense += tx.amount;
        }
      }
    }

    const incomeDeltaPct =
      prevMonthIncome > 0 ? Math.round(((monthIncome - prevMonthIncome) / prevMonthIncome) * 100) : null;
    const expenseDeltaPct =
      prevMonthExpense > 0 ? Math.round(((monthExpense - prevMonthExpense) / prevMonthExpense) * 100) : null;

    const monthSavings = monthIncome - monthExpense;
    const savingsRate = monthIncome > 0 ? Math.round((monthSavings / monthIncome) * 100) : 0;

    const totalGoalsSaved = personalGoals.reduce((s, g) => s + g.savedAmount, 0);
    const totalLent = personalDebts
      .filter((d) => d.direction === 'lent' && d.status === 'open')
      .reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0);
    const totalBorrowed = personalDebts
      .filter((d) => d.direction === 'borrowed' && d.status === 'open')
      .reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0);

    const netCash = totalIncome - totalExpense;
    const netWorth = netCash + totalGoalsSaved + totalLent - totalBorrowed;

    // Live per-wallet balances
    const walletBalances = accounts.map((acc) => {
      let bal = acc.openingBalance;
      for (const tx of scopedTransactions) {
        if (tx.kind === 'income' && tx.accountId === acc.id) bal += tx.amount;
        else if (tx.kind === 'expense' && tx.accountId === acc.id) bal -= tx.amount;
        else if (tx.kind === 'transfer') {
          if (tx.accountId === acc.id) bal -= tx.amount;
          if (tx.toAccountId === acc.id) bal += tx.amount;
        }
      }
      return { account: acc, balance: bal };
    });

    const spendSegments = Array.from(expenseByCat.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, value], idx) => ({
        label,
        value,
        color: SPEND_COLORS[idx % SPEND_COLORS.length],
      }));

    const chartData = Array.from({ length: 7 }).map((_, idx) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - idx));
      const iso = toISODate(d);
      let inc = 0;
      let exp = 0;
      for (const tx of scopedTransactions) {
        if (tx.date !== iso) continue;
        if (tx.kind === 'income') inc += tx.amount;
        else if (tx.kind === 'expense') exp += tx.amount;
      }
      return {
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        primary: inc,
        secondary: exp,
      };
    });

    const budgetAlerts = personalBudgets
      .map((b) => {
        const spent = expenseByCat.get(b.category) || 0;
        const pct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
        return { budget: b, spent, pct };
      })
      .filter((a) => a.pct >= 80)
      .sort((a, b) => b.pct - a.pct);

    return {
      monthIncome,
      monthExpense,
      prevMonthIncome,
      prevMonthExpense,
      incomeDeltaPct,
      expenseDeltaPct,
      monthSavings,
      savingsRate,
      netCash,
      netWorth,
      totalGoalsSaved,
      totalLent,
      totalBorrowed,
      expenseByCat,
      incomeByCat,
      walletBalances,
      spendSegments,
      chartData,
      budgetAlerts,
    };
  }, [accounts, scopedTransactions, personalBudgets, personalGoals, personalDebts, monthRange.from, monthRange.to]);

  // Send budget & due recurring alerts to the mobile status bar instead of showing banners on the dashboard
  useEffect(() => {
    if (summary.budgetAlerts.length > 0) {
      const key = `budget:${today}:${summary.budgetAlerts
        .map((a) => `${a.budget.category}:${Math.floor(a.pct / 10) * 10}`)
        .join(',')}`;
      const body = summary.budgetAlerts
        .map((a) => `${a.budget.category} (${a.pct}%)`)
        .join(', ');
      void notifyStatusBarOnce(key, 42010, 'Budget Alert', body);
    }
  }, [summary.budgetAlerts, today]);

  useEffect(() => {
    if (dueRecurring.length > 0) {
      const key = `recurring:${today}:${dueRecurring.map((t) => t.id).join(',')}`;
      const body = dueRecurring
        .slice(0, 3)
        .map((tx) => `${tx.title} (${formatMoney(tx.amount, currency)})`)
        .join(', ');
      void notifyStatusBarOnce(
        key,
        42011,
        `Recurring Due (${dueRecurring.length})`,
        body
      );
    }
  }, [dueRecurring, today, currency]);

  const allUsedCategories = useMemo(
    () => Array.from(new Set(scopedTransactions.map((tx) => tx.category))).sort(),
    [scopedTransactions]
  );

  const filteredTransactions = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Compute chronological running balance for the selected wallet (or all wallets)
    const opening =
      walletFilter === 'all'
        ? accounts.reduce((s, a) => s + a.openingBalance, 0)
        : accounts.find((a) => a.id === walletFilter)?.openingBalance || 0;

    const chronological = [...scopedTransactions].sort(
      (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)
    );

    const runningMap = new Map<string, number>();
    let running = opening;
    for (const tx of chronological) {
      let delta = 0;
      if (walletFilter === 'all') {
        if (tx.kind === 'income') delta = tx.amount;
        else if (tx.kind === 'expense') delta = -tx.amount;
      } else {
        if (tx.kind === 'income' && tx.accountId === walletFilter) delta = tx.amount;
        else if (tx.kind === 'expense' && tx.accountId === walletFilter) delta = -tx.amount;
        else if (tx.kind === 'transfer') {
          if (tx.accountId === walletFilter) delta -= tx.amount;
          if (tx.toAccountId === walletFilter) delta += tx.amount;
        }
      }
      running += delta;
      runningMap.set(tx.id, running);
    }

    return scopedTransactions
      .filter((tx) => {
        if (walletFilter === 'all') return true;
        return tx.accountId === walletFilter || tx.toAccountId === walletFilter;
      })
      .filter((tx) => tx.date >= range.from && tx.date <= range.to)
      .filter((tx) => (kindFilter === 'all' ? true : tx.kind === kindFilter))
      .filter((tx) => (categoryFilter === 'all' ? true : tx.category === categoryFilter))
      .filter(
        (tx) =>
          !q ||
          tx.title.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          tx.accountName.toLowerCase().includes(q)
      )
      .map((tx) => ({ ...tx, runningBalance: runningMap.get(tx.id) ?? 0 }));
  }, [scopedTransactions, accounts, walletFilter, range.from, range.to, kindFilter, categoryFilter, query]);

  const filteredTotals = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const tx of filteredTransactions) {
      if (tx.kind === 'income') inc += tx.amount;
      else if (tx.kind === 'expense') exp += tx.amount;
    }
    return { inc, exp, net: inc - exp };
  }, [filteredTransactions]);

  const openTxModal = (kind: PersonalTxKind) => {
    setEditingTx(null);
    setTxErrors({});
    setTxModalKind(kind);
    setTxTitle('');
    setTxAmount('');
    setTxNotes('');
    setTxDate(today);
    setTxRecurring('none');
    setTxCategory(
      kind === 'income'
        ? PERSONAL_INCOME_CATEGORIES[0]
        : kind === 'expense'
          ? PERSONAL_EXPENSE_CATEGORIES[0]
          : 'Transfer'
    );
    setTxAccountId(accounts[0]?.id || '');
    setTxToAccountId(accounts[1]?.id || accounts[0]?.id || '');
    setTxBookId(activeBookId === 'all' ? cashBooks[0]?.id || DEFAULT_BOOK_ID : activeBookId);
    setTxCategoryTouched(false);
    setTxWalletTouched(false);
  };

  const openEditTx = (tx: PersonalTransaction) => {
    setEditingTx(tx);
    setTxErrors({});
    setTxModalKind(tx.kind);
    setTxTitle(tx.title);
    setTxCategory(tx.category);
    setTxAmount(String(fromMinorUnits(tx.amount, currency)));
    setTxAccountId(tx.accountId);
    setTxToAccountId(tx.toAccountId || '');
    setTxBookId(tx.bookId || DEFAULT_BOOK_ID);
    setTxDate(tx.date);
    setTxRecurring(tx.recurring);
    setTxNotes(tx.notes || '');
  };

  useEffect(() => {
    const action = searchParams.get('action');
    if (action === 'cashin' || action === 'cashout') {
      openTxModal(action === 'cashin' ? 'income' : 'expense');
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Desktop keyboard shortcuts: Shift+I (Cash In), Shift+E (Cash Out)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement | null)?.isContentEditable) {
        return;
      }
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key.toLowerCase() === 'i') {
          e.preventDefault();
          openTxModal('income');
        } else if (e.key.toLowerCase() === 'e') {
          e.preventDefault();
          openTxModal('expense');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [accounts, activeBookId, cashBooks]);

  const openBookModal = (book?: CashBook) => {
    setEditingBook(book || null);
    setBookName(book?.name || '');
    setBookDesc(book?.description || '');
    setBookModalOpen(true);
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookName.trim()) return;
    if (editingBook) {
      await renameBook(editingBook.id, bookName, bookDesc);
    } else {
      await createBook(bookName, bookDesc);
    }
    setBookModalOpen(false);
    setEditingBook(null);
    setBookName('');
    setBookDesc('');
  };

  // Safe, zero-eval arithmetic parser for quick amount calculations (e.g. "15+25", "12*4", "100/2")
  const evaluateAmountExpr = (raw: string): number => {
    const cleaned = raw.replace(/,/g, '').replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/');
    if (!cleaned || !/^[0-9.+\-*/]+$/.test(cleaned)) return NaN;
    const tokens = cleaned.match(/\d+(?:\.\d+)?|[+\-*/]/g);
    if (!tokens || tokens.length === 0) return NaN;

    // First pass: * and /
    const stack: Array<number | string> = [];
    let i = 0;
    while (i < tokens.length) {
      const tok = tokens[i];
      if (tok === '*' || tok === '/') {
        const prev = stack.pop();
        const next = Number(tokens[i + 1]);
        if (typeof prev !== 'number' || !Number.isFinite(next) || (tok === '/' && next === 0)) {
          return NaN;
        }
        stack.push(tok === '*' ? prev * next : prev / next);
        i += 2;
      } else if (tok === '+' || tok === '-') {
        stack.push(tok);
        i += 1;
      } else {
        stack.push(Number(tok));
        i += 1;
      }
    }

    // Second pass: + and -
    let total = typeof stack[0] === 'number' ? stack[0] : NaN;
    for (let j = 1; j < stack.length; j += 2) {
      const op = stack[j];
      const val = stack[j + 1];
      if (typeof val !== 'number' || !Number.isFinite(val)) return NaN;
      if (op === '+') total += val;
      else if (op === '-') total -= val;
      else return NaN;
    }
    return Number.isFinite(total) ? Math.round(total * 100) / 100 : NaN;
  };

  const validateTxForm = (): boolean => {
    const errors: Partial<
      Record<'title' | 'category' | 'amount' | 'accountId' | 'toAccountId' | 'date', string>
    > = {};

    const trimmedTitle = txTitle.trim();
    if (!trimmedTitle) {
      errors.title = 'Please enter a title or description.';
    } else if (trimmedTitle.length < 2) {
      errors.title = 'Title must be at least 2 characters.';
    } else if (trimmedTitle.length > 80) {
      errors.title = 'Title must be 80 characters or fewer.';
    }

    if (txModalKind !== 'transfer' && !txCategory.trim()) {
      errors.category = 'Please select a category.';
    }

    const numericAmt = evaluateAmountExpr(String(txAmount));
    if (!String(txAmount).trim()) {
      errors.amount = 'Please enter an amount.';
    } else if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
      errors.amount = 'Enter a valid amount or math expression (e.g. 15+25) greater than 0.';
    } else if (numericAmt > 999_999_999) {
      errors.amount = 'Amount is too large.';
    }

    const acc = accounts.find((a) => a.id === txAccountId) || accounts[0];
    if (!acc) {
      errors.accountId = 'Please add or select a wallet first.';
    }

    if (txModalKind === 'transfer') {
      const toAcc = accounts.find((a) => a.id === txToAccountId);
      if (!toAcc) {
        errors.toAccountId = 'Please select a destination wallet.';
      } else if (acc && toAcc.id === acc.id) {
        errors.toAccountId = 'Destination wallet must be different from source wallet.';
      }
    }

    if (!txDate || !/^\d{4}-\d{2}-\d{2}$/.test(txDate)) {
      errors.date = 'Please choose a valid date.';
    }

    setTxErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const saveTransaction = async (keepOpen: boolean) => {
    if (!txModalKind) return;
    if (!validateTxForm()) return;
    const acc = accounts.find((a) => a.id === txAccountId) || accounts[0];
    const toAcc = accounts.find((a) => a.id === txToAccountId);
    if (!acc) return;

    const resolvedAmount = evaluateAmountExpr(String(txAmount));
    const amountMinor = toMinorUnits(Number.isFinite(resolvedAmount) ? resolvedAmount : txAmount, currency);
    if (amountMinor <= 0) return;

    const record: PersonalTransaction = {
      id: editingTx?.id || uid('ptx'),
      bookId: txBookId || DEFAULT_BOOK_ID,
      kind: txModalKind,
      title: txTitle.trim() || txCategory,
      category: txCategory,
      amount: amountMinor,
      accountId: acc.id,
      accountName: acc.name,
      toAccountId: txModalKind === 'transfer' ? toAcc?.id : undefined,
      toAccountName: txModalKind === 'transfer' ? toAcc?.name : undefined,
      date: txDate,
      recurring: txRecurring,
      notes: txNotes.trim() || undefined,
      createdAt: editingTx?.createdAt || new Date().toISOString(),
    };

    await db.personalTransactions.put(record);
    const kindLabel =
      txModalKind === 'income' ? 'Cash In' : txModalKind === 'expense' ? 'Cash Out' : 'Transfer';
    showToast(`${editingTx ? 'Updated' : 'Saved'} ${kindLabel} (${formatMoney(amountMinor, currency)})`);

    setEditingTx(null);
    setTxTitle('');
    setTxAmount('');
    setTxNotes('');
    setTxRecurring('none');
    if (!keepOpen) {
      setTxModalKind(null);
    }
    await refresh();
  };

  const handleSaveTx = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveTransaction(false);
  };

  const handleDuplicateTx = async () => {
    if (!editingTx) return;
    const clone: PersonalTransaction = {
      ...editingTx,
      id: uid('ptx'),
      date: today,
      createdAt: new Date().toISOString(),
    };
    await db.personalTransactions.add(clone);
    setTxModalKind(null);
    setEditingTx(null);
    showToast(`Duplicated "${clone.title}" to today`);
    await refresh();
  };

  const handleShareTx = async () => {
    if (!editingTx) return;
    const kindLabel =
      editingTx.kind === 'income'
        ? 'Cash In (+)'
        : editingTx.kind === 'expense'
          ? 'Cash Out (−)'
          : 'Transfer';
    const sign = editingTx.kind === 'income' ? '+' : editingTx.kind === 'expense' ? '-' : '';
    const lines = [
      `Hisaably Receipt`,
      `Title: ${editingTx.title}`,
      `Type: ${kindLabel}`,
      `Amount: ${sign}${formatMoney(editingTx.amount, currency)}`,
      `Category: ${editingTx.category}`,
      `Wallet: ${editingTx.accountName}${editingTx.toAccountName ? ` → ${editingTx.toAccountName}` : ''}`,
      `Date: ${formatDisplayDate(editingTx.date)}`,
      ...(editingTx.notes ? [`Note: ${editingTx.notes}`] : []),
    ];
    const modeRes = await shareDocument(`Hisaably — ${editingTx.title}`, lines.join('\n'));
    showToast(modeRes === 'shared' ? 'Receipt shared' : 'Receipt copied to clipboard');
  };

  const handleImportCSV = async (file: File) => {
    const raw = await file.text();
    const lines = raw
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      showToast('CSV file has no transaction rows.');
      return;
    }

    const parseCsvLine = (line: string): string[] => {
      const cells: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === ',' && !inQuotes) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    };

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const idxDate = headers.findIndex((h) => h.includes('date'));
    const idxType = headers.findIndex((h) => h.includes('type') || h.includes('kind'));
    const idxCat = headers.findIndex((h) => h.includes('category'));
    const idxTitle = headers.findIndex((h) => h.includes('title') || h.includes('desc') || h.includes('name'));
    const idxWallet = headers.findIndex((h) => h.includes('wallet') || h.includes('account'));
    const idxAmt = headers.findIndex((h) => h.includes('amount'));

    if (idxAmt === -1) {
      showToast('CSV must include an "Amount" column.');
      return;
    }

    const defaultAcc = accounts[0];
    const targetBookId = activeBookId === 'all' ? DEFAULT_BOOK_ID : activeBookId;
    const now = new Date().toISOString();
    const toAdd: PersonalTransaction[] = [];

    for (let r = 1; r < lines.length; r++) {
      const cols = parseCsvLine(lines[r]);
      const rawAmt = Number((cols[idxAmt] || '').replace(/[^0-9.-]/g, ''));
      if (!Number.isFinite(rawAmt) || rawAmt === 0) continue;

      const rawType = (idxType >= 0 ? cols[idxType] : '').toLowerCase();
      const kind: PersonalTransaction['kind'] =
        rawType.includes('in') || rawType.includes('credit') || rawAmt > 0 && !rawType.includes('out') && !rawType.includes('exp') && rawType.includes('inc')
          ? 'income'
          : rawType.includes('trans')
            ? 'transfer'
            : rawAmt < 0 || rawType.includes('out') || rawType.includes('exp') || rawType.includes('debit')
              ? 'expense'
              : 'income';

      const dateVal = idxDate >= 0 && /^\d{4}-\d{2}-\d{2}/.test(cols[idxDate] || '')
        ? cols[idxDate].slice(0, 10)
        : today;
      const category = (idxCat >= 0 && cols[idxCat]) || (kind === 'income' ? 'Other Income' : 'Other Expense');
      const title = (idxTitle >= 0 && cols[idxTitle]) || category;
      const walletName = idxWallet >= 0 ? cols[idxWallet] : '';
      const matchedAcc =
        accounts.find((a) => a.name.toLowerCase() === walletName.toLowerCase()) || defaultAcc;

      toAdd.push({
        id: uid('ptx'),
        bookId: targetBookId,
        kind,
        title: title.slice(0, 80),
        category,
        amount: toMinorUnits(Math.abs(rawAmt), currency),
        accountId: matchedAcc?.id || 'acc_cash',
        accountName: matchedAcc?.name || walletName || 'Cash',
        date: dateVal,
        recurring: 'none',
        createdAt: now,
      });
    }

    if (toAdd.length === 0) {
      showToast('No valid entries found in CSV.');
      return;
    }

    await db.personalTransactions.bulkAdd(toAdd);
    await refresh();
    showToast(`Imported ${toAdd.length} entries from CSV`);
  };

  const openWalletModal = (acc?: Account) => {
    setCustomWalletTypes(listCustomWalletTypes(accounts));
    setWNewTypeInput('');
    if (acc) {
      setEditingWallet(acc);
      setWName(acc.name);
      setWType(acc.type);
      setWCustomType(acc.customType || '');
      setWOpening(String(fromMinorUnits(acc.openingBalance || 0, currency)));
    } else {
      setEditingWallet(null);
      setWName('');
      setWType('cash');
      setWCustomType('');
      setWOpening('0');
    }
    setWalletOpen(true);
  };

  const closeWalletModal = () => {
    setWalletOpen(false);
    setEditingWallet(null);
  };

  const handleAddCustomWalletType = () => {
    const label = wNewTypeInput.trim();
    if (!label) return;
    const builtIn = BUILT_IN_WALLET_TYPES.find((t) => t.label.toLowerCase() === label.toLowerCase());
    if (builtIn) {
      setWType(builtIn.value);
      setWCustomType('');
    } else {
      saveCustomWalletType(label);
      setCustomWalletTypes(listCustomWalletTypes(accounts));
      setWType('other');
      setWCustomType(label);
    }
    setWNewTypeInput('');
  };

  const handleSaveWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness) return;
    const name = wName.trim();
    if (!name) return;
    const customType = wType === 'other' && wCustomType.trim() ? wCustomType.trim() : undefined;
    const openingBalance = toMinorUnits(wOpening || 0, currency);

    if (editingWallet) {
      const updated: Account = {
        ...editingWallet,
        name,
        type: wType,
        customType,
        openingBalance,
      };
      await db.accounts.put(updated);
      if (editingWallet.name !== name) {
        // Keep existing ledger entries showing the new wallet name
        await db.personalTransactions.where('accountId').equals(editingWallet.id).modify({ accountName: name });
        await db.personalTransactions
          .filter((t) => t.toAccountId === editingWallet.id)
          .modify({ toAccountName: name });
      }
      showToast(`Updated wallet "${name}"`);
    } else {
      const acc: Account = {
        id: uid('acc'),
        businessId: activeBusiness.id,
        name,
        type: wType,
        customType,
        openingBalance,
        createdAt: new Date().toISOString(),
      };
      await db.accounts.add(acc);
      showToast(`Added wallet "${name}"`);
    }
    closeWalletModal();
    setWName('');
    setWOpening('0');
    setWCustomType('');
    await refresh();
  };

  const openNewBudgetModal = (category?: string, currentLimit?: number) => {
    const firstUnbudgeted =
      PERSONAL_EXPENSE_CATEGORIES.find(
        (c) => !personalBudgets.some((b) => b.category === c)
      ) || PERSONAL_EXPENSE_CATEGORIES[0];
    setBCategory(category || firstUnbudgeted);
    setBLimit(
      currentLimit && currentLimit > 0 ? String(fromMinorUnits(currentLimit, currency)) : ''
    );
    setBudgetOpen(true);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const limitMinor = toMinorUnits(bLimit, currency);
    if (limitMinor <= 0) {
      showToast('Please enter a monthly limit greater than 0.');
      return;
    }
    const existing = personalBudgets.find((b) => b.category === bCategory);
    const record: PersonalBudget = {
      id: existing?.id || uid('pbd'),
      category: bCategory,
      monthlyLimit: limitMinor,
      month: thisMonth,
    };
    await db.personalBudgets.put(record);
    setBudgetOpen(false);
    setBLimit('');
    await refresh();
    showToast(`Saved ${bCategory} budget (${formatMoney(limitMinor, currency)})`);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const record: PersonalGoal = {
      id: uid('pgl'),
      name: gName.trim(),
      targetAmount: toMinorUnits(gTarget, currency),
      savedAmount: toMinorUnits(gSaved || 0, currency),
      deadline: gDeadline || undefined,
      createdAt: new Date().toISOString(),
    };
    await db.personalGoals.add(record);
    setGoalOpen(false);
    setGName('');
    setGTarget('');
    setGSaved('0');
    setGDeadline('');
    await refresh();
  };

  const handleSaveDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    const record: PersonalDebt = {
      id: uid('pdb'),
      direction: dDirection,
      personName: dPerson.trim(),
      phone: dPhone.trim() || undefined,
      amount: toMinorUnits(dAmount, currency),
      paidAmount: 0,
      dueDate: dDueDate || undefined,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    await db.personalDebts.add(record);
    setDebtOpen(false);
    setDPerson('');
    setDPhone('');
    setDAmount('');
    setDDueDate('');
    await refresh();
  };

  const handlePayDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingDebt) return;
    const acc = accounts.find((a) => a.id === debtPayAccId) || accounts[0];
    if (!acc) return;
    const payMinor = toMinorUnits(debtPayAmt, currency);
    if (payMinor <= 0) return;

    const newPaid = Math.min(payingDebt.amount, payingDebt.paidAmount + payMinor);
    const isSettled = newPaid >= payingDebt.amount;

    await db.transaction('rw', [db.personalDebts, db.personalTransactions], async () => {
      await db.personalDebts.update(payingDebt.id, {
        paidAmount: newPaid,
        status: isSettled ? 'settled' : 'open',
      });
      await db.personalTransactions.add({
        id: uid('ptx'),
        kind: payingDebt.direction === 'lent' ? 'income' : 'expense',
        title:
          payingDebt.direction === 'lent'
            ? `IOU Repayment from ${payingDebt.personName}`
            : `IOU Repayment to ${payingDebt.personName}`,
        category: payingDebt.direction === 'lent' ? 'Other Income' : 'Other',
        amount: payMinor,
        accountId: acc.id,
        accountName: acc.name,
        date: today,
        recurring: 'none',
        createdAt: new Date().toISOString(),
      });
    });

    setPayingDebt(null);
    setDebtPayAmt('');
    await refresh();
  };

  const handleGoalContribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contributingGoal) return;
    const addMinor = toMinorUnits(goalContribAmt, currency);
    if (addMinor <= 0) return;
    await db.personalGoals.update(contributingGoal.id, {
      savedAmount: Math.min(contributingGoal.targetAmount, contributingGoal.savedAmount + addMinor),
    });
    setContributingGoal(null);
    setGoalContribAmt('');
    await refresh();
  };

  const modals = (
    <>
      <Dialog
        open={!!txModalKind}
        onClose={() => setTxModalKind(null)}
        title={
          txModalKind === 'income'
            ? 'Add Personal Income'
            : txModalKind === 'expense'
              ? 'Add Personal Expense'
              : 'Transfer Between Wallets'
        }
      >
        <form onSubmit={handleSaveTx} noValidate className="space-y-3.5">
          {txModalKind !== 'transfer' && (
            <div className="flex items-center gap-2 p-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/70">
              <button
                type="button"
                onClick={() => {
                  if (txModalKind === 'income') return;
                  setTxModalKind('income');
                  if (!incomeCategories.includes(txCategory)) {
                    setTxCategory(incomeCategories[0] || 'Salary');
                  }
                }}
                className={`flex-1 h-9 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  txModalKind === 'income'
                    ? 'bg-[var(--success)] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                Income
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextKind: PersonalTxKind = txModalKind === 'income' ? 'expense' : 'income';
                  setTxModalKind(nextKind);
                  const nextOpts = nextKind === 'income' ? incomeCategories : expenseCategories;
                  if (!nextOpts.includes(txCategory)) {
                    setTxCategory(nextOpts[0] || (nextKind === 'income' ? 'Salary' : 'Food & Dining'));
                  }
                }}
                title={txModalKind === 'income' ? 'Switch to Cash Out' : 'Switch to Income'}
                aria-label="Switch between Income and Cash Out"
                className="w-9 h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--primary)] hover:border-[var(--primary)] flex items-center justify-center shrink-0 transition-transform active:scale-95"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (txModalKind === 'expense') return;
                  setTxModalKind('expense');
                  if (!expenseCategories.includes(txCategory)) {
                    setTxCategory(expenseCategories[0] || 'Food & Dining');
                  }
                }}
                className={`flex-1 h-9 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  txModalKind === 'expense'
                    ? 'bg-[var(--danger)] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                <TrendingDown className="w-3.5 h-3.5" />
                Cash Out
              </button>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Title / Description <span className="text-[var(--danger)]">*</span>
            </label>
            <input
              required
              maxLength={80}
              value={txTitle}
              onChange={(e) => {
                const nextTitle = e.target.value;
                setTxTitle(nextTitle);
                if (txErrors.title) setTxErrors((prev) => ({ ...prev, title: undefined }));
                if (!editingTx && txModalKind && txModalKind !== 'transfer') {
                  const needle = nextTitle.trim().toLowerCase();
                  const opts =
                    txModalKind === 'income'
                      ? incomeCategories
                      : expenseCategories;
                  const historyMatch =
                    needle.length >= 2
                      ? personalTransactions.find(
                          (t) =>
                            t.kind === txModalKind &&
                            t.title.trim().toLowerCase().includes(needle)
                        )
                      : undefined;
                  if (!txCategoryTouched) {
                    if (historyMatch && opts.includes(historyMatch.category)) {
                      setTxCategory(historyMatch.category);
                    } else {
                      const suggested = suggestCategoryFromTitle(nextTitle, opts);
                      if (suggested) setTxCategory(suggested);
                    }
                  }
                  if (!txWalletTouched && historyMatch && accounts.some((a) => a.id === historyMatch.accountId)) {
                    setTxAccountId(historyMatch.accountId);
                  }
                }
              }}
              placeholder={txModalKind === 'income' ? 'Monthly Salary' : 'Groceries / Uber / Dinner'}
              aria-invalid={Boolean(txErrors.title)}
              className={`w-full h-10 px-3 rounded-xl border bg-[var(--surface-elevated)] text-sm ${txErrors.title ? 'border-[var(--danger)]' : 'border-[var(--border)]'
                }`}
            />
            {txErrors.title && (
              <p className="mt-1 text-[11px] font-medium text-[var(--danger)]">{txErrors.title}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {txModalKind !== 'transfer' && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Category <span className="text-[var(--danger)]">*</span>
                </label>
                <SearchableCategorySelect
                  value={txCategory}
                  options={
                    txModalKind === 'income'
                      ? incomeCategories
                      : expenseCategories
                  }
                  onChange={(val) => {
                    setTxCategory(val);
                    setTxCategoryTouched(true);
                    if (txErrors.category) setTxErrors((prev) => ({ ...prev, category: undefined }));
                  }}
                />
                {txErrors.category && (
                  <p className="mt-1 text-[11px] font-medium text-[var(--danger)]">
                    {txErrors.category}
                  </p>
                )}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Amount ({currency}) <span className="text-[var(--danger)]">*</span>
                </label>
                {/[+\-*/×÷]/.test(txAmount) && (() => {
                  const preview = evaluateAmountExpr(txAmount);
                  return Number.isFinite(preview) && preview > 0 ? (
                    <span className="px-1.5 py-0.5 rounded-md bg-[var(--primary-soft)] text-[var(--primary)] text-[11px] font-bold font-mono-num">
                      = {formatMoney(toMinorUnits(preview, currency), currency)}
                    </span>
                  ) : null;
                })()}
              </div>
              <input
                type="text"
                inputMode="decimal"
                required
                placeholder="0.00 or 15+25"
                value={txAmount}
                onChange={(e) => {
                  setTxAmount(e.target.value);
                  if (txErrors.amount) setTxErrors((prev) => ({ ...prev, amount: undefined }));
                }}
                onBlur={() => {
                  if (/[+\-*/×÷]/.test(txAmount)) {
                    const resolved = evaluateAmountExpr(txAmount);
                    if (Number.isFinite(resolved) && resolved > 0) {
                      setTxAmount(String(resolved));
                    }
                  }
                }}
                aria-invalid={Boolean(txErrors.amount)}
                className={`w-full h-10 px-3 rounded-xl border bg-[var(--surface-elevated)] text-sm font-mono-num ${txErrors.amount ? 'border-[var(--danger)]' : 'border-[var(--border)]'
                  }`}
              />
              {txErrors.amount && (
                <p className="mt-1 text-[11px] font-medium text-[var(--danger)]">{txErrors.amount}</p>
              )}
              <div className="flex flex-wrap gap-1 mt-1.5">
                {(currency === 'SOS' ? [1000, 5000, 10000, 25000, 50000] : [5, 10, 20, 50, 100]).map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setTxAmount(String(amt));
                      if (txErrors.amount) setTxErrors((prev) => ({ ...prev, amount: undefined }));
                    }}
                    className="px-2 py-0.5 rounded-[4px] border border-[var(--border)] bg-[var(--surface-elevated)] text-[11px] font-mono-num text-[var(--text-secondary)] hover:text-[var(--text)] hover:border-[var(--primary)]"
                  >
                    {amt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {txModalKind === 'transfer' ? 'From Wallet' : 'Wallet / Account'}{' '}
                <span className="text-[var(--danger)]">*</span>
              </label>
              <select
                value={txAccountId}
                onChange={(e) => {
                  setTxAccountId(e.target.value);
                  setTxWalletTouched(true);
                  if (txErrors.accountId || txErrors.toAccountId) {
                    setTxErrors((prev) => ({ ...prev, accountId: undefined, toAccountId: undefined }));
                  }
                }}
                aria-invalid={Boolean(txErrors.accountId)}
                className={`w-full h-10 px-3 rounded-xl border bg-[var(--surface-elevated)] text-sm ${txErrors.accountId ? 'border-[var(--danger)]' : 'border-[var(--border)]'
                  }`}
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              {txErrors.accountId && (
                <p className="mt-1 text-[11px] font-medium text-[var(--danger)]">
                  {txErrors.accountId}
                </p>
              )}
            </div>
            {txModalKind === 'transfer' ? (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  To Wallet <span className="text-[var(--danger)]">*</span>
                </label>
                <select
                  value={txToAccountId}
                  onChange={(e) => {
                    setTxToAccountId(e.target.value);
                    if (txErrors.toAccountId) {
                      setTxErrors((prev) => ({ ...prev, toAccountId: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(txErrors.toAccountId)}
                  className={`w-full h-10 px-3 rounded-xl border bg-[var(--surface-elevated)] text-sm ${txErrors.toAccountId ? 'border-[var(--danger)]' : 'border-[var(--border)]'
                    }`}
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                {txErrors.toAccountId && (
                  <p className="mt-1 text-[11px] font-medium text-[var(--danger)]">
                    {txErrors.toAccountId}
                  </p>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Recurring
                </label>
                <select
                  value={txRecurring}
                  onChange={(e) => setTxRecurring(e.target.value as 'none' | 'weekly' | 'monthly')}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
                >
                  <option value="none">One-time</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Date <span className="text-[var(--danger)]">*</span>
            </label>
            <input
              type="date"
              required
              value={txDate}
              onChange={(e) => {
                setTxDate(e.target.value);
                if (txErrors.date) setTxErrors((prev) => ({ ...prev, date: undefined }));
              }}
              aria-invalid={Boolean(txErrors.date)}
              className={`w-full h-10 px-3 rounded-xl border bg-[var(--surface-elevated)] text-sm ${txErrors.date ? 'border-[var(--danger)]' : 'border-[var(--border)]'
                }`}
            />
            {txErrors.date && (
              <p className="mt-1 text-[11px] font-medium text-[var(--danger)]">{txErrors.date}</p>
            )}
          </div>

          {cashBooks.length > 1 && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Cashbook
              </label>
              <select
                value={txBookId}
                onChange={(e) => setTxBookId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              >
                {cashBooks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Notes / Remark (Optional)
            </label>
            <input
              type="text"
              placeholder="Receipt #, reference, or note"
              value={txNotes}
              onChange={(e) => setTxNotes(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-1.5">
              {editingTx && (
                <>
                  <Button type="button" variant="secondary" size="sm" onClick={() => void handleDuplicateTx()}>
                    <Copy className="w-3.5 h-3.5" />
                    Duplicate
                  </Button>
                  <Button type="button" variant="secondary" size="sm" onClick={() => void handleShareTx()}>
                    <Share2 className="w-3.5 h-3.5" />
                    Share
                  </Button>
                </>
              )}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setTxModalKind(null)}>
                Cancel
              </Button>
              {!editingTx && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void saveTransaction(true)}
                >
                  Save & Add Another
                </Button>
              )}
              <Button type="submit">Save Entry</Button>
            </div>
          </div>
        </form>
      </Dialog>

      <Dialog open={budgetOpen} onClose={() => setBudgetOpen(false)} title="Set Monthly Budget">
        <form onSubmit={handleSaveBudget} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Expense Category
            </label>
            <SearchableCategorySelect
              value={bCategory}
              options={expenseCategories}
              onChange={setBCategory}
            />
            {(summary.expenseByCat.get(bCategory) || 0) > 0 && (
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                Spent this month in {bCategory}:{' '}
                <strong className="text-[var(--text)]">
                  {formatMoney(summary.expenseByCat.get(bCategory) || 0, currency)}
                </strong>
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Monthly Limit ({currency})
            </label>
            <input
              type="number"
              required
              min="1"
              step="any"
              placeholder="e.g. 200"
              value={bLimit}
              onChange={(e) => setBLimit(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm font-mono-num"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {(currency === 'SOS' ? [50000, 100000, 250000, 500000] : [50, 100, 250, 500, 1000]).map(
                (amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setBLimit(String(amt))}
                    className="px-2.5 py-1 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] text-[11px] font-mono-num font-semibold text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--text)]"
                  >
                    {amt}
                  </button>
                )
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setBudgetOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Budget</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={goalOpen} onClose={() => setGoalOpen(false)} title="New Savings Goal">
        <form onSubmit={handleSaveGoal} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Goal Name
            </label>
            <input
              required
              value={gName}
              onChange={(e) => setGName(e.target.value)}
              placeholder="Emergency Fund / Umrah / Car"
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Target Amount
              </label>
              <input
                type="number"
                required
                min="1"
                step="any"
                value={gTarget}
                onChange={(e) => setGTarget(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Already Saved
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={gSaved}
                onChange={(e) => setGSaved(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Target Date (Optional)
            </label>
            <input
              type="date"
              value={gDeadline}
              onChange={(e) => setGDeadline(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setGoalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Goal</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={debtOpen} onClose={() => setDebtOpen(false)} title="Record Personal IOU / Loan">
        <form onSubmit={handleSaveDebt} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Type</label>
            <select
              value={dDirection}
              onChange={(e) => setDDirection(e.target.value as 'lent' | 'borrowed')}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            >
              <option value="lent">Money I Lent (They owe me)</option>
              <option value="borrowed">Money I Borrowed (I owe them)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Person Name
              </label>
              <input
                required
                value={dPerson}
                onChange={(e) => setDPerson(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Amount
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={dAmount}
                onChange={(e) => setDAmount(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Phone (Optional)
              </label>
              <input
                value={dPhone}
                onChange={(e) => setDPhone(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={dDueDate}
                onChange={(e) => setDDueDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setDebtOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save IOU</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={walletOpen}
        onClose={closeWalletModal}
        title={editingWallet ? 'Edit Wallet / Account' : 'Add Wallet / Account'}
      >
        <form onSubmit={handleSaveWallet} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Wallet Name
            </label>
            <input
              required
              value={wName}
              onChange={(e) => setWName(e.target.value)}
              placeholder="EVC Plus / Cash / Bank"
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Wallet Type</label>
            <div className="flex flex-wrap gap-1.5">
              {BUILT_IN_WALLET_TYPES.map((t) => {
                const active = wType === t.value && !wCustomType;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => {
                      setWType(t.value);
                      setWCustomType('');
                    }}
                    className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition-colors ${
                      active
                        ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-xs'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--primary)]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
              {customWalletTypes.map((label) => {
                const active = wType === 'other' && wCustomType.toLowerCase() === label.toLowerCase();
                return (
                  <span
                    key={label}
                    className={`inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1.5 rounded-full text-[11px] font-semibold border transition-colors ${
                      active
                        ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-xs'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-dashed border-[var(--border)] hover:border-[var(--primary)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setWType('other');
                        setWCustomType(label);
                      }}
                    >
                      {label}
                    </button>
                    <button
                      type="button"
                      title={`Remove "${label}" type`}
                      onClick={() => {
                        removeCustomWalletType(label);
                        setCustomWalletTypes(listCustomWalletTypes(accounts));
                        if (active) {
                          setWType('other');
                          setWCustomType('');
                        }
                      }}
                      className={`w-4 h-4 rounded-full flex items-center justify-center ${active ? 'hover:bg-white/20' : 'hover:text-[var(--danger)]'}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setWType('other');
                  setWCustomType('');
                }}
                className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition-colors ${
                  wType === 'other' && !wCustomType
                    ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-xs'
                    : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--primary)]'
                }`}
              >
                Other
              </button>
            </div>

            <div className="mt-2 flex items-center gap-2">
              <input
                value={wNewTypeInput}
                onChange={(e) => setWNewTypeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomWalletType();
                  }
                }}
                placeholder="Create new type (e.g. Hawala, Crypto, Premier Wallet)"
                className="flex-1 min-w-0 h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs"
              />
              <Button type="button" size="sm" variant="secondary" onClick={handleAddCustomWalletType} disabled={!wNewTypeInput.trim()}>
                <Plus className="w-3.5 h-3.5" />
                Add Type
              </Button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Opening Balance
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={wOpening}
              onChange={(e) => setWOpening(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={closeWalletModal}>
              Cancel
            </Button>
            <Button type="submit">{editingWallet ? 'Save Changes' : 'Add Wallet'}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={backupOpen} onClose={() => setBackupOpen(false)} title="Backup & Data Management">
        <div className="space-y-4 text-sm">
          <p className="text-xs text-[var(--text-secondary)]">
            Export your personal income, expenses, budgets, goals, and IOUs as a JSON backup file, restore a previous backup, or clear sample data to start fresh.
          </p>
          {backupMsg && (
            <div className="p-2.5 rounded-xl bg-[var(--primary-soft)] text-xs text-[var(--primary)]">
              {backupMsg}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={async () => {
                const payload = {
                  app: 'HisaablyPersonal',
                  version: 2,
                  exportedAt: new Date().toISOString(),
                  cashBooks,
                  personalTransactions,
                  personalBudgets,
                  personalGoals,
                  personalDebts,
                };
                downloadFile(
                  `Hisaably_Personal_Backup_${today}.json`,
                  JSON.stringify(payload, null, 2),
                  'application/json'
                );
                setBackupMsg('Backup exported successfully.');
              }}
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </Button>
            <label className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[var(--border)] text-xs font-medium cursor-pointer hover:bg-[var(--surface-elevated)]">
              <Upload className="w-3.5 h-3.5" />
              Restore JSON
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const parsed = JSON.parse(await file.text());
                    if (parsed.app !== 'HisaablyPersonal') throw new Error('Invalid backup file');
                    await db.transaction(
                      'rw',
                      [db.cashBooks, db.personalTransactions, db.personalBudgets, db.personalGoals, db.personalDebts],
                      async () => {
                        await Promise.all([
                          db.cashBooks.clear(),
                          db.personalTransactions.clear(),
                          db.personalBudgets.clear(),
                          db.personalGoals.clear(),
                          db.personalDebts.clear(),
                        ]);
                        if (parsed.cashBooks?.length) {
                          await db.cashBooks.bulkPut(parsed.cashBooks);
                        } else {
                          await ensureDefaultCashBook();
                        }
                        if (parsed.personalTransactions?.length)
                          await db.personalTransactions.bulkPut(parsed.personalTransactions);
                        if (parsed.personalBudgets?.length)
                          await db.personalBudgets.bulkPut(parsed.personalBudgets);
                        if (parsed.personalGoals?.length)
                          await db.personalGoals.bulkPut(parsed.personalGoals);
                        if (parsed.personalDebts?.length)
                          await db.personalDebts.bulkPut(parsed.personalDebts);
                      }
                    );
                    setBackupMsg('Backup restored.');
                    await refresh();
                  } catch {
                    setBackupMsg('Invalid backup file.');
                  }
                }}
              />
            </label>
            <Button
              size="sm"
              variant="danger"
              onClick={async () => {
                if (!window.confirm('Clear all transactions, budgets, goals, IOUs, and reset balances to zero?')) return;
                await db.transaction(
                  'rw',
                  [
                    db.personalTransactions,
                    db.personalBudgets,
                    db.personalGoals,
                    db.personalDebts,
                    db.cashBooks,
                    db.accounts,
                    db.businesses,
                  ],
                  async () => {
                    await Promise.all([
                      db.personalTransactions.clear(),
                      db.personalBudgets.clear(),
                      db.personalGoals.clear(),
                      db.personalDebts.clear(),
                      db.cashBooks.clear(),
                    ]);
                    await ensureDefaultCashBook();
                    const allAccs = await db.accounts.toArray();
                    await Promise.all(
                      allAccs.map((a) => db.accounts.update(a.id, { openingBalance: 0 }))
                    );
                    if (activeBusiness) {
                      await db.businesses.update(activeBusiness.id, { currency: 'USD' });
                    }
                  }
                );
                setBackupMsg('All data and balances cleared.');
                await refresh();
              }}
            >
              Start Fresh
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={privacyPolicyOpen}
        onClose={() => setPrivacyPolicyOpen(false)}
        title="Hisaably Privacy Policy"
        maxWidth="max-w-lg"
      >
        <div className="space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed max-h-[65vh] overflow-y-auto pr-1">
          <div className="p-3 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--border)]">
            <div className="font-semibold text-[var(--text)] mb-1">1. Local-First &amp; Offline Storage</div>
            <p>
              Your cashbooks, transactions, wallets, budgets, savings goals, and IOUs are stored locally on your device so Hisaably works fast and offline without requiring an account.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--border)]">
            <div className="font-semibold text-[var(--text)] mb-1">2. Google Sign-In &amp; Cloud Sync</div>
            <p>
              If you choose to sign in with Google, your name, email, and cashbook backup are stored privately under your own Firebase user account so you can sync across your phone and desktop. Other users cannot view or access your records.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--border)]">
            <div className="font-semibold text-[var(--text)] mb-1">3. AI Assistant (Gemini)</div>
            <p>
              When you use Ask Finance AI or AI Quick Entry, only the prompt or cashbook summary needed to answer your request is sent to Google Gemini. Your financial data is never sold or used for third-party advertising.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--border)]">
            <div className="font-semibold text-[var(--text)] mb-1">4. Full Control Over Your Data</div>
            <p>
              You can export all your records anytime (JSON, CSV, Excel, PDF), protect your app with a 4-digit PIN, or clear your local workspace at any time from Settings.
            </p>
          </div>
          <div className="flex justify-end pt-1">
            <Button size="sm" onClick={() => setPrivacyPolicyOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={deleteAccountOpen}
        onClose={() => setDeleteAccountOpen(false)}
        title="Delete Account & Data?"
      >
        <div className="space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
          <div className="p-3 rounded-xl border border-[var(--danger)]/30 bg-red-500/10 text-[var(--danger)]">
            This permanently deletes your cloud backup from Firebase Firestore, signs you out, and clears all local cashbooks, transactions, custom categories, wallet rules, and Recycle Bin items on this device. This action cannot be undone.
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button size="sm" variant="secondary" onClick={() => setDeleteAccountOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={authLoading}
              onClick={async () => {
                await deleteAccountAndData();
                setDeleteAccountOpen(false);
                await refresh();
                showToast('Account cloud backup and local data deleted');
              }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Permanently
            </Button>
          </div>
        </div>
      </Dialog>

      <SignOutWarningDialog
        open={logoutWarningMode !== null}
        mode={logoutWarningMode || 'signout'}
        email={firebaseUser?.email}
        lastSyncedAt={lastCloudSyncAt}
        onClose={() => setLogoutWarningMode(null)}
        onSyncAndProceed={async () => {
          await syncCloudNow();
          if (logoutWarningMode === 'switch') {
            await switchGoogleAccount();
          } else {
            await signOutGoogle();
          }
        }}
        onProceedWithoutSync={async () => {
          if (logoutWarningMode === 'switch') {
            await switchGoogleAccount();
          } else {
            await signOutGoogle();
          }
        }}
      />

      <Dialog
        open={!!payingDebt}
        onClose={() => setPayingDebt(null)}
        title={
          payingDebt
            ? `${payingDebt.direction === 'lent' ? 'Receive Repayment' : 'Pay Back'} — ${payingDebt.personName
            }`
            : ''
        }
      >
        <form onSubmit={handlePayDebt} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Amount ({currency})
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={debtPayAmt}
                onChange={(e) => setDebtPayAmt(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Wallet
              </label>
              <select
                value={debtPayAccId}
                onChange={(e) => setDebtPayAccId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setPayingDebt(null)}>
              Cancel
            </Button>
            <Button type="submit">Record Repayment</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={!!contributingGoal}
        onClose={() => setContributingGoal(null)}
        title={contributingGoal ? `Add Savings — ${contributingGoal.name}` : ''}
      >
        <form onSubmit={handleGoalContribute} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Amount to Add ({currency})
            </label>
            <input
              type="number"
              required
              min="0.01"
              step="any"
              value={goalContribAmt}
              onChange={(e) => setGoalContribAmt(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setContributingGoal(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Contribution</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={bookModalOpen}
        onClose={() => setBookModalOpen(false)}
        title={editingBook ? `Rename Book — ${editingBook.name}` : 'Create New Cashbook'}
      >
        <form onSubmit={handleSaveBook} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Book Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Shop Book, Home Expenses, Travel 2026"
              value={bookName}
              onChange={(e) => setBookName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Description (Optional)
            </label>
            <input
              type="text"
              placeholder="What is this book used for?"
              value={bookDesc}
              onChange={(e) => setBookDesc(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setBookModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingBook ? 'Save Book' : 'Create Book'}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={recycleBinOpen}
        onClose={() => setRecycleBinOpen(false)}
        title={`Recycle Bin (${recycleBinItems.length})`}
      >
        <div className="space-y-3">
          <p className="text-xs text-[var(--text-secondary)]">
            Deleted items are kept here for 30 days so you can restore them anytime.
          </p>

          {recycleBinItems.length === 0 ? (
            <div className="py-8 text-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-elevated)]/40">
              <Trash2 className="w-7 h-7 mx-auto text-[var(--text-muted)] mb-2 opacity-60" />
              <div className="text-sm font-semibold text-[var(--text)]">Recycle Bin is empty</div>
              <div className="text-xs text-[var(--text-muted)] mt-0.5">
                Deleted transactions, budgets, goals, and IOUs will appear here.
              </div>
            </div>
          ) : (
            <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
              {recycleBinItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[var(--primary-soft)] text-[var(--primary)]">
                        {item.kind}
                      </span>
                      <span className="font-semibold text-xs sm:text-sm text-[var(--text)] truncate">
                        {item.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                      {item.summary} · Deleted {new Date(item.deletedAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        await restoreRecycleBinItem(item);
                        showToast(`Restored "${item.label}"`);
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Restore
                    </Button>
                    <button
                      type="button"
                      title="Delete permanently"
                      onClick={() => {
                        removeFromRecycleBin(item.id);
                        setRecycleBinItems(listRecycleBin());
                      }}
                      className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--text-muted)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
            {recycleBinItems.length > 0 ? (
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  clearRecycleBin();
                  setRecycleBinItems([]);
                  showToast('Recycle Bin emptied');
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Empty Bin
              </Button>
            ) : (
              <span />
            )}
            <Button size="sm" variant="secondary" onClick={() => setRecycleBinOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Dialog>

      {toastMsg && (
        <div
          role="status"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-[6px] border border-[var(--primary)]/30 bg-[var(--surface)] shadow-md text-xs font-semibold text-[var(--text)] flex items-center gap-2.5 no-print animate-fade-slide"
        >
          <Check className="w-3.5 h-3.5 text-[var(--success)] shrink-0" />
          <span>{toastMsg}</span>
          {lastDeletedBinItem && (
            <button
              type="button"
              onClick={() => void handleUndoDelete()}
              className="px-2 py-0.5 rounded-md bg-[var(--primary-soft)] text-[var(--primary)] font-bold hover:opacity-85 shrink-0"
            >
              Undo {undoSecondsLeft > 0 ? `(${undoSecondsLeft}s)` : ''}
            </button>
          )}
        </div>
      )}
    </>
  );

  if (section === 'transactions') {
    const activeFilterCount = [
      preset !== 'all',
      walletFilter !== 'all',
      categoryFilter !== 'all',
      kindFilter !== 'all',
    ].filter(Boolean).length;

    const resetTxFilters = () => {
      setQuery('');
      setWalletFilter('all');
      setCategoryFilter('all');
      setKindFilter('all');
      setPreset('all');
    };

    const presetLabels: Record<DateRangePreset, string> = {
      today: 'Today',
      yesterday: 'Yesterday',
      this_week: 'This Week',
      this_month: 'This Month',
      last_month: 'Last Month',
      all: 'All Time',
      custom: 'Custom Range',
    };

    const activeWalletName =
      walletFilter !== 'all' ? accounts.find((a) => a.id === walletFilter)?.name : null;

    return (
      <div className="space-y-3.5 sm:space-y-5">
        <div className="lg:hidden flex items-center justify-between gap-2 no-print">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--primary)] truncate">
              <BookOpen className="w-3 h-3 shrink-0" />
              <span className="truncate">{activeBook ? activeBook.name : 'All Cashbooks'}</span>
            </div>
            <h1 className="font-display text-xl font-bold text-[var(--text)] tracking-tight truncate">
              Transactions
            </h1>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                exportToCSV(
                  'Hisaably_Cashbook',
                  ['Date', 'Type', 'Category', 'Title', 'Wallet', 'Amount', 'Running Balance'],
                  filteredTransactions.map((t) => [
                    t.date,
                    t.kind === 'income' ? 'Cash In' : t.kind === 'expense' ? 'Cash Out' : 'Transfer',
                    t.category,
                    t.title,
                    t.accountName,
                    fromMinorUnits(t.amount, currency),
                    fromMinorUnits(t.runningBalance, currency),
                  ])
                );
                showToast('CSV exported');
              }}
              aria-label="Export CSV"
              className="h-9 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold text-[var(--text-secondary)] inline-flex items-center gap-1 shadow-xs active:scale-95 transition-transform"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => triggerPrintPDF(`Hisaably_${activeBook ? activeBook.name : 'Cashbook'}`)}
              aria-label="Print"
              className="w-9 h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] inline-flex items-center justify-center shadow-xs active:scale-95 transition-transform"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setRecycleBinItems(listRecycleBin());
                setRecycleBinOpen(true);
              }}
              aria-label="Recycle Bin"
              title="Recycle Bin"
              className="relative w-9 h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] inline-flex items-center justify-center shadow-xs active:scale-95 transition-transform"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {recycleBinItems.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--primary)] text-white text-[9px] font-bold flex items-center justify-center">
                  {recycleBinItems.length}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="hidden lg:block">
          <PageHeader
            title="Transactions"
            subtitle="Cash In (+), Cash Out (−), and live running balance per entry"
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xs">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setRecycleBinItems(listRecycleBin());
                      setRecycleBinOpen(true);
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Recycle Bin{recycleBinItems.length > 0 ? ` (${recycleBinItems.length})` : ''}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      exportToCSV(
                        'Hisaably_Cashbook',
                        ['Date', 'Type', 'Category', 'Title', 'Wallet', 'Amount', 'Running Balance'],
                        filteredTransactions.map((t) => [
                          t.date,
                          t.kind === 'income' ? 'Cash In' : t.kind === 'expense' ? 'Cash Out' : 'Transfer',
                          t.category,
                          t.title,
                          t.accountName,
                          fromMinorUnits(t.amount, currency),
                          fromMinorUnits(t.runningBalance, currency),
                        ])
                      );
                      showToast('CSV exported');
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      exportToExcel(
                        'Hisaably_Cashbook',
                        'Cashbook',
                        ['Date', 'Type', 'Category', 'Title', 'Wallet', 'Amount', 'Running Balance'],
                        filteredTransactions.map((t) => [
                          t.date,
                          t.kind === 'income' ? 'Cash In' : t.kind === 'expense' ? 'Cash Out' : 'Transfer',
                          t.category,
                          t.title,
                          t.accountName,
                          fromMinorUnits(t.amount, currency),
                          fromMinorUnits(t.runningBalance, currency),
                        ])
                      );
                      showToast('Excel exported');
                    }}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Excel
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => triggerPrintPDF(`Hisaably_${activeBook ? activeBook.name : 'Cashbook'}`)}
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print / PDF
                  </Button>
                </div>
                <div className="inline-flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openTxModal('expense')}
                  >
                    <Plus className="w-3.5 h-3.5 text-[var(--danger)]" />
                    Cash Out (−)
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => openTxModal('income')}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Cash In (+)
                  </Button>
                </div>
              </div>
            }
          />
        </div>

        {/* Clean, Organized Filter Toolbar */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-3.5 space-y-2.5 shadow-xs no-print">
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <SearchBar value={query} onChange={setQuery} placeholder="Search title, category, or wallet..." />
            </div>

            {/* Mobile Filter Drawer Toggle */}
            <button
              type="button"
              onClick={() => setTxFiltersOpen((v) => !v)}
              aria-expanded={txFiltersOpen}
              className={`sm:hidden inline-flex items-center gap-1.5 h-9 px-2.5 rounded-[6px] border text-xs font-semibold shrink-0 transition-colors ${txFiltersOpen || activeFilterCount > 0
                ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]'
                : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-[var(--primary)] text-white text-[10px] font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Desktop Type Segmented Control */}
            <div className="hidden sm:inline-flex items-center p-0.5 rounded-[7px] border border-[var(--border)] bg-[var(--surface-elevated)] shrink-0">
              {(['all', 'income', 'expense', 'transfer'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`px-2.5 py-1 rounded-[5px] text-xs font-semibold capitalize transition-colors ${kindFilter === k
                    ? 'bg-[var(--primary)] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                    }`}
                >
                  {k}
                </button>
              ))}
            </div>

            {(activeFilterCount > 0 || query) && (
              <button
                type="button"
                onClick={resetTxFilters}
                title="Reset filters"
                className="hidden sm:inline-flex items-center gap-1 h-9 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text)] shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>

          {/* Mobile 1-Tap Type Filter Pills */}
          <div className="sm:hidden flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {([
              { id: 'all', label: 'All' },
              { id: 'income', label: 'Cash In (+)' },
              { id: 'expense', label: 'Cash Out (−)' },
              { id: 'transfer', label: 'Transfer' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setKindFilter(item.id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${kindFilter === item.id
                  ? item.id === 'income'
                    ? 'bg-[var(--success)] text-white border-[var(--success)] shadow-xs'
                    : item.id === 'expense'
                      ? 'bg-[var(--danger)] text-white border-[var(--danger)] shadow-xs'
                      : 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-xs'
                  : 'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-secondary)]'
                  }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Mobile Active Filter Summary Pills when drawer is collapsed */}
          {!txFiltersOpen && activeFilterCount > 0 && (
            <div className="sm:hidden flex items-center gap-1.5 flex-wrap pt-0.5">
              {preset !== 'all' && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border)] text-[11px] font-medium text-[var(--text-secondary)]">
                  {presetLabels[preset]}
                </span>
              )}
              {kindFilter !== 'all' && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border)] text-[11px] font-medium text-[var(--text-secondary)] capitalize">
                  {kindFilter}
                </span>
              )}
              {activeWalletName && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border)] text-[11px] font-medium text-[var(--text-secondary)]">
                  {activeWalletName}
                </span>
              )}
              {categoryFilter !== 'all' && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border)] text-[11px] font-medium text-[var(--text-secondary)]">
                  {categoryFilter}
                </span>
              )}
              <button
                type="button"
                onClick={resetTxFilters}
                className="text-[11px] font-semibold text-[var(--primary)] hover:underline ms-auto"
              >
                Clear
              </button>
            </div>
          )}

          {/* Filter Controls (Collapsible on mobile, clean single row on desktop) */}
          <div className={`${txFiltersOpen ? 'block' : 'hidden'} sm:block pt-1 sm:pt-0 border-t border-[var(--border)]/60 sm:border-t-0 space-y-2.5 sm:space-y-0`}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                aria-label="Date range"
                value={preset}
                onChange={(e) => setPreset(e.target.value as DateRangePreset)}
                className="h-9 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-medium min-w-0"
              >
                {(['today', 'this_week', 'this_month', 'last_month', 'all', 'custom'] as DateRangePreset[]).map((p) => (
                  <option key={p} value={p}>
                    Period: {presetLabels[p]}
                  </option>
                ))}
              </select>

              <select
                aria-label="Wallet filter"
                value={walletFilter}
                onChange={(e) => setWalletFilter(e.target.value)}
                className="h-9 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-medium min-w-0"
              >
                <option value="all">All Wallets</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Category filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-medium min-w-0"
              >
                <option value="all">All Categories</option>
                {allUsedCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {preset === 'custom' && (
              <div className="flex items-center gap-2 pt-2 text-xs">
                <input
                  type="date"
                  aria-label="From date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="flex-1 sm:flex-none h-8 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] text-xs"
                />
                <span className="text-[var(--text-muted)]">to</span>
                <input
                  type="date"
                  aria-label="To date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="flex-1 sm:flex-none h-8 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] text-xs"
                />
              </div>
            )}

            {/* Mobile Type Segmented Control + Reset */}
            <div className="sm:hidden space-y-2 pt-0.5">
              <div className="grid grid-cols-4 p-0.5 rounded-[7px] border border-[var(--border)] bg-[var(--surface-elevated)]">
                {(['all', 'income', 'expense', 'transfer'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKindFilter(k)}
                    className={`py-1.5 rounded-[5px] text-xs font-semibold capitalize text-center transition-colors ${kindFilter === k
                      ? 'bg-[var(--primary)] text-white'
                      : 'text-[var(--text-secondary)]'
                      }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
              {(activeFilterCount > 0 || query) && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={resetTxFilters}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset all filters
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="print-container space-y-4">
          <div className="hidden print-only">
            <div className="border-b border-black/20 pb-2 mb-3">
              <div className="text-lg font-bold">
                Hisaably — {activeBook ? activeBook.name : 'All Cashbooks'} (Cash In &amp; Cash Out)
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Period: {formatDisplayDate(range.from)} – {formatDisplayDate(range.to)} · Generated{' '}
                {formatDisplayDate(today)}
              </div>
            </div>

            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b-2 border-black/30 text-left">
                  <th className="py-2 pr-3 font-semibold">Date</th>
                  <th className="py-2 pr-3 font-semibold">Category</th>
                  <th className="py-2 pr-3 font-semibold">Account</th>
                  <th className="py-2 px-3 font-semibold text-right">Cash In (+)</th>
                  <th className="py-2 px-3 font-semibold text-right">Cash Out (−)</th>
                  <th className="py-2 pl-3 font-semibold text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions
                  .filter((t) => t.kind === 'income' || t.kind === 'expense')
                  .map((t) => (
                    <tr key={t.id} className="border-b border-black/10">
                      <td className="py-1.5 pr-3 whitespace-nowrap">{formatDisplayDate(t.date)}</td>
                      <td className="py-1.5 pr-3">{t.category}</td>
                      <td className="py-1.5 pr-3">{t.accountName}</td>
                      <td className="py-1.5 px-3 text-right tabular-nums font-medium">
                        {t.kind === 'income' ? formatMoney(t.amount, currency) : '—'}
                      </td>
                      <td className="py-1.5 px-3 text-right tabular-nums font-medium">
                        {t.kind === 'expense' ? formatMoney(t.amount, currency) : '—'}
                      </td>
                      <td className="py-1.5 pl-3 text-right tabular-nums font-semibold">
                        {formatMoney(t.runningBalance, currency)}
                      </td>
                    </tr>
                  ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-black/30 font-bold">
                  <td colSpan={3} className="py-2 pr-3">
                    Total ({filteredTransactions.filter((t) => t.kind === 'income' || t.kind === 'expense').length} entries)
                  </td>
                  <td className="py-2 px-3 text-right tabular-nums">
                    {formatMoney(filteredTotals.inc, currency)}
                  </td>
                  <td className="py-2 px-3 text-right tabular-nums">
                    {formatMoney(filteredTotals.exp, currency)}
                  </td>
                  <td className="py-2 pl-3 text-right tabular-nums">
                    {formatMoney(filteredTotals.net, currency, { showSign: true })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Due Recurring Quick Post Bar */}
          {dueRecurring.length > 0 && (
            <div className="no-print rounded-2xl border border-[var(--primary)]/30 bg-[var(--surface)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
              <div className="flex items-center gap-2 min-w-0">
                <RefreshCw className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                <span className="text-xs font-semibold text-[var(--text)] truncate">
                  {dueRecurring.length} recurring {dueRecurring.length === 1 ? 'entry is' : 'entries are'} due today
                </span>
              </div>
              <Button size="sm" onClick={() => void postDueRecurring(dueRecurring)}>
                <Check className="w-3.5 h-3.5" />
                Post All ({dueRecurring.length})
              </Button>
            </div>
          )}

          {/* Redesigned Cashflow Summary Hero Card */}
          {(() => {
            const totalFlow = filteredTotals.inc + filteredTotals.exp;
            const inPct = totalFlow > 0 ? Math.round((filteredTotals.inc / totalFlow) * 100) : 50;
            const outPct = totalFlow > 0 ? 100 - inPct : 0;
            return (
              <div
                className="rounded-2xl border border-[var(--border)] p-3.5 sm:p-4 shadow-xs space-y-3 no-print"
                style={{
                  background:
                    'linear-gradient(135deg, color-mix(in srgb, var(--primary) 8%, var(--surface)), var(--surface))',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Filtered Cash Flow
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border)] text-[10px] font-semibold text-[var(--text-secondary)] tabular-nums">
                    {filteredTransactions.length} {filteredTransactions.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
                <div className="grid grid-cols-3 divide-x divide-[var(--border)]">
                  <div className="pe-2 sm:pe-4">
                    <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <span className="w-2 h-2 rounded-full bg-[var(--success)] shrink-0" />
                      <span className="truncate">Cash In</span>
                    </div>
                    <div className="text-sm sm:text-xl font-bold font-mono-num text-[var(--success)] mt-1 truncate">
                      +{formatMoney(filteredTotals.inc, currency)}
                    </div>
                  </div>
                  <div className="px-2 sm:px-4">
                    <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <span className="w-2 h-2 rounded-full bg-[var(--danger)] shrink-0" />
                      <span className="truncate">Cash Out</span>
                    </div>
                    <div className="text-sm sm:text-xl font-bold font-mono-num text-[var(--danger)] mt-1 truncate">
                      -{formatMoney(filteredTotals.exp, currency)}
                    </div>
                  </div>
                  <div className="ps-2 sm:ps-4">
                    <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <span className="w-2 h-2 rounded-full bg-[var(--primary)] shrink-0" />
                      <span className="truncate">Net Flow</span>
                    </div>
                    <div
                      className={`text-sm sm:text-xl font-bold font-mono-num mt-1 truncate ${filteredTotals.net >= 0 ? 'text-[var(--text)]' : 'text-[var(--danger)]'
                        }`}
                    >
                      {formatMoney(filteredTotals.net, currency, { showSign: true })}
                    </div>
                  </div>
                </div>
                {totalFlow > 0 && (
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-[var(--surface-elevated)] overflow-hidden flex">
                      <div
                        className="h-full bg-[var(--success)] transition-all duration-300"
                        style={{ width: `${inPct}%` }}
                      />
                      <div
                        className="h-full bg-[var(--danger)] transition-all duration-300"
                        style={{ width: `${outPct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] font-medium text-[var(--text-muted)] tabular-nums">
                      <span>{inPct}% Inflow</span>
                      <span>{outPct}% Outflow</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          <FinancialCard className="no-print">
            {filteredTransactions.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-sm text-[var(--text-muted)]">
                  No cashbook entries match this filter.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 no-print">
                  {(query ||
                    walletFilter !== 'all' ||
                    categoryFilter !== 'all' ||
                    kindFilter !== 'all' ||
                    preset !== 'all') && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setQuery('');
                          setWalletFilter('all');
                          setCategoryFilter('all');
                          setKindFilter('all');
                          setPreset('all');
                        }}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset Filters
                      </Button>
                    )}
                  <Button size="sm" onClick={() => openTxModal('income')}>
                    <Plus className="w-3.5 h-3.5" />
                    Cash In (+)
                  </Button>
                </div>
              </div>
            ) : (() => {
              const sorted = [...filteredTransactions].sort((a, b) => {
                if (txSort === 'oldest') {
                  return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
                }
                if (txSort === 'highest') {
                  return b.amount - a.amount || b.date.localeCompare(a.date);
                }
                return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
              });

              const yestDate = new Date();
              yestDate.setDate(yestDate.getDate() - 1);
              const yesterdayIso = toISODate(yestDate);

              const formatGroupLabel = (iso: string) => {
                if (iso === today) return `Today — ${formatDisplayDate(iso)}`;
                if (iso === yesterdayIso) return `Yesterday — ${formatDisplayDate(iso)}`;
                return formatDisplayDate(iso);
              };

              const renderRow = (tx: (typeof sorted)[number]) => {
                const bookName =
                  activeBookId === 'all'
                    ? cashBooks.find((b) => b.id === (tx.bookId || DEFAULT_BOOK_ID))?.name
                    : null;
                return (
                  <div
                    key={tx.id}
                    className="group py-3 px-2 -mx-2 rounded-xl flex items-center justify-between gap-2.5 sm:gap-3 hover:bg-[var(--surface-elevated)]/70 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => openEditTx(tx)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-start"
                    >
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ring-1 ring-inset ${tx.kind === 'income'
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 ring-emerald-500/20'
                          : tx.kind === 'expense'
                            ? 'bg-red-500/12 text-red-700 dark:text-red-300 ring-red-500/20'
                            : 'bg-sky-500/12 text-sky-700 dark:text-sky-300 ring-sky-500/20'
                          }`}
                      >
                        {tx.kind === 'transfer' ? (
                          <ArrowLeftRight className="w-4 h-4" />
                        ) : (
                          <CategoryIcon category={tx.category} className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-sm text-[var(--text)] truncate">{tx.title}</span>
                          {bookName && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-[var(--primary-soft)] text-[10px] font-semibold text-[var(--primary)]">
                              {bookName}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] truncate mt-0.5">
                          {txSort === 'highest' && <span>{formatDisplayDate(tx.date)} ·</span>}
                          <span className="truncate">{tx.category}</span>
                          <span>·</span>
                          <span className="truncate font-medium text-[var(--text-secondary)]">
                            {tx.kind === 'transfer' && tx.toAccountName
                              ? `${tx.accountName} → ${tx.toAccountName}`
                              : tx.accountName}
                          </span>
                        </div>
                        {tx.notes && (
                          <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5 italic">
                            {tx.notes}
                          </div>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                      <div className="text-end me-1">
                        <div
                          className={`font-bold tabular-nums text-sm ${tx.kind === 'income'
                            ? 'text-[var(--success)]'
                            : tx.kind === 'expense'
                              ? 'text-[var(--danger)]'
                              : 'text-[var(--text)]'
                            }`}
                        >
                          {tx.kind === 'income' ? '+' : tx.kind === 'expense' ? '-' : ''}
                          {formatMoney(tx.amount, currency)}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          Bal: {formatMoney(tx.runningBalance, currency)}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Duplicate to today"
                        className="hidden sm:inline-flex"
                        onClick={async () => {
                          const { runningBalance: _rb, ...rawTx } = tx;
                          await db.personalTransactions.add({
                            ...rawTx,
                            id: uid('ptx'),
                            date: today,
                            createdAt: new Date().toISOString(),
                          });
                          await refresh();
                          showToast(`Duplicated "${tx.title}" to today`);
                        }}
                      >
                        <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Edit"
                        className="hidden sm:inline-flex"
                        onClick={() => openEditTx(tx)}
                      >
                        <Pencil className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Delete"
                        onClick={async () => {
                          const { runningBalance: _rb, ...rawTx } = tx;
                          const binItem = moveToRecycleBin({
                            kind: 'transaction',
                            label: tx.title,
                            summary: `${tx.kind === 'income' ? '+' : tx.kind === 'expense' ? '-' : '⇄'}${formatMoney(tx.amount, currency)} · ${tx.category} · ${tx.date}`,
                            data: rawTx,
                          });
                          setRecycleBinItems(listRecycleBin());
                          await db.personalTransactions.delete(tx.id);
                          await refresh();
                          showToast(`Moved "${tx.title}" to Recycle Bin`, binItem);
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      </Button>
                    </div>
                  </div>
                );
              };

              // Group by date when sorting chronologically
              const groups: { date: string; items: typeof sorted; dayIn: number; dayOut: number }[] = [];
              if (txSort !== 'highest') {
                for (const tx of sorted) {
                  let g = groups[groups.length - 1];
                  if (!g || g.date !== tx.date) {
                    g = { date: tx.date, items: [], dayIn: 0, dayOut: 0 };
                    groups.push(g);
                  }
                  g.items.push(tx);
                  if (tx.kind === 'income') g.dayIn += tx.amount;
                  else if (tx.kind === 'expense') g.dayOut += tx.amount;
                }
              }

              return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      {sorted.length} {sorted.length === 1 ? 'entry' : 'entries'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-[var(--text-muted)] hidden sm:inline">Sort:</span>
                      <select
                        aria-label="Sort transactions"
                        value={txSort}
                        onChange={(e) => setTxSort(e.target.value as 'newest' | 'oldest' | 'highest')}
                        className="h-7 px-2 rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-medium"
                      >
                        <option value="newest">Newest First</option>
                        <option value="oldest">Oldest First</option>
                        <option value="highest">Highest Amount</option>
                      </select>
                    </div>
                  </div>

                  {txSort === 'highest' ? (
                    <div className="divide-y divide-[var(--border)]">{sorted.map(renderRow)}</div>
                  ) : (
                    <div className="space-y-4">
                      {groups.map((g) => (
                        <div key={g.date} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-xl bg-[var(--surface-elevated)]/90 border border-[var(--border)]/60 text-[11px] font-semibold text-[var(--text-secondary)]">
                            <span>{formatGroupLabel(g.date)}</span>
                            <span className="flex items-center gap-2 font-mono-num">
                              {g.dayIn > 0 && (
                                <span className="text-[var(--success)]">
                                  +{formatMoney(g.dayIn, currency)}
                                </span>
                              )}
                              {g.dayOut > 0 && (
                                <span className="text-[var(--danger)]">
                                  -{formatMoney(g.dayOut, currency)}
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="divide-y divide-[var(--border)]/70">
                            {g.items.map(renderRow)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </FinancialCard>
        </div>

        {/* Mobile & Tablet Bottom-Right Floating Action Button (+) */}
        {fabOpen && (
          <div
            className="lg:hidden fixed inset-0 z-20 bg-black/20 no-print"
            onClick={() => setFabOpen(false)}
          />
        )}
        <div className="lg:hidden fixed right-4 bottom-[calc(82px+env(safe-area-inset-bottom))] z-30 flex flex-col items-end gap-2 no-print">
          {fabOpen && (
            <div className="flex flex-col items-end gap-2 animate-fade-slide">
              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  openTxModal('income');
                }}
                className="inline-flex items-center gap-2 h-10 px-3.5 rounded-full bg-[var(--success)] text-white text-xs font-semibold shadow-md"
              >
                <Plus className="w-4 h-4" />
                Cash In (Income)
              </button>
              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  openTxModal('expense');
                }}
                className="inline-flex items-center gap-2 h-10 px-3.5 rounded-full bg-[var(--danger)] text-white text-xs font-semibold shadow-md"
              >
                <Plus className="w-4 h-4" />
                Cash Out (Expense)
              </button>
              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  openTxModal('transfer');
                }}
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] text-xs font-semibold shadow-md"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--primary)]" />
                Transfer
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setFabOpen((v) => !v)}
            aria-label={fabOpen ? 'Close quick add menu' : 'Add transaction'}
            className="w-13 h-13 rounded-full bg-[var(--primary)] text-white shadow-lg flex items-center justify-center transition-transform active:scale-95"
          >
            <Plus className={`w-6 h-6 transition-transform duration-200 ${fabOpen ? 'rotate-45' : ''}`} />
          </button>
        </div>
        {modals}
      </div>
    );
  }

  if (section === 'budgets') {
    // Deduplicate by category (preferring current month if multiple exist)
    const uniqueBudgetsMap = new Map<string, PersonalBudget>();
    for (const b of personalBudgets) {
      const prev = uniqueBudgetsMap.get(b.category);
      if (!prev || b.month === thisMonth) {
        uniqueBudgetsMap.set(b.category, b);
      }
    }
    const activeBudgets = Array.from(uniqueBudgetsMap.values());

    const totalBudgeted = activeBudgets.reduce((s, b) => s + b.monthlyLimit, 0);
    const totalBudgetSpent = activeBudgets.reduce(
      (s, b) => s + (summary.expenseByCat.get(b.category) || 0),
      0
    );
    const totalRemaining = totalBudgeted - totalBudgetSpent;
    const overallPct =
      totalBudgeted > 0 ? Math.min(100, Math.round((totalBudgetSpent / totalBudgeted) * 100)) : 0;
    const nowDate = new Date();
    const daysInMonth = new Date(nowDate.getFullYear(), nowDate.getMonth() + 1, 0).getDate();
    const daysLeft = Math.max(1, daysInMonth - nowDate.getDate() + 1);
    const dailyAllowance = totalRemaining > 0 ? Math.round(totalRemaining / daysLeft) : 0;

    const unbudgetedTopCats = [...summary.expenseByCat.entries()]
      .filter(([cat]) => !activeBudgets.some((b) => b.category === cat))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    const handleAutoSuggestBudgets = async () => {
      if (unbudgetedTopCats.length === 0) return;
      await db.personalBudgets.bulkAdd(
        unbudgetedTopCats.map(([cat, spent]) => ({
          id: uid('pbd'),
          category: cat,
          monthlyLimit: Math.max(spent, Math.round(spent * 1.15)),
          month: thisMonth,
        }))
      );
      await refresh();
      showToast(`Created ${unbudgetedTopCats.length} smart starter budgets`);
    };

    return (
      <div className="space-y-4 sm:space-y-5">
        {/* Mobile Budgets Header (< sm) */}
        <div className="sm:hidden flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">
              <PiggyBank className="w-3 h-3 shrink-0" />
              <span>{thisMonth} · {daysLeft}d left</span>
            </div>
            <h1 className="font-display text-xl font-bold text-[var(--text)] tracking-tight truncate">
              Budgets
            </h1>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {unbudgetedTopCats.length > 0 && (
              <button
                type="button"
                onClick={() => void handleAutoSuggestBudgets()}
                className="h-9 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold text-[var(--primary)] inline-flex items-center gap-1 shadow-xs active:scale-95 transition-transform"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Auto ({unbudgetedTopCats.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => openNewBudgetModal()}
              className="h-9 px-3 rounded-xl bg-[var(--primary)] text-white text-xs font-bold inline-flex items-center gap-1 shadow-xs active:scale-95 transition-transform"
            >
              <Plus className="w-3.5 h-3.5" />
              Set Budget
            </button>
          </div>
        </div>

        <div className="hidden sm:block">
          <PageHeader
            title="Monthly Budgets"
            subtitle={`Spending limits for ${thisMonth} · ${daysLeft} day${daysLeft === 1 ? '' : 's'} left`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {unbudgetedTopCats.length > 0 && (
                  <Button size="sm" variant="secondary" onClick={() => void handleAutoSuggestBudgets()}>
                    <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" />
                    Auto-Suggest ({unbudgetedTopCats.length})
                  </Button>
                )}
                <Button size="sm" onClick={() => openNewBudgetModal()}>
                  <Plus className="w-4 h-4" />
                  Set Budget
                </Button>
              </div>
            }
          />
        </div>

        {activeBudgets.length > 0 && (
          <div
            className="rounded-3xl sm:rounded-2xl border border-[var(--border)] p-4 sm:p-5 shadow-xs space-y-3"
            style={{
              background:
                'radial-gradient(circle at top right, color-mix(in srgb, var(--primary) 16%, transparent), transparent 60%), linear-gradient(135deg, color-mix(in srgb, var(--primary) 10%, var(--surface)), var(--surface))',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Monthly Budget Health ({activeBudgets.length} {activeBudgets.length === 1 ? 'category' : 'categories'})
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  totalBudgetSpent > totalBudgeted
                    ? 'bg-red-500/15 text-[var(--danger)]'
                    : overallPct >= 80
                      ? 'bg-amber-500/15 text-[var(--warning)]'
                      : 'bg-emerald-500/15 text-[var(--success)]'
                }`}
              >
                {totalBudgetSpent > totalBudgeted ? 'Over Limit' : overallPct >= 80 ? 'Near Limit' : 'On Track'}
              </span>
            </div>
            <div className="grid grid-cols-3 divide-x divide-[var(--border)]">
              <div className="pe-2 sm:pe-4">
                <div className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Budgeted
                </div>
                <div className="text-sm sm:text-xl font-bold font-mono-num text-[var(--text)] mt-0.5 truncate">
                  {formatMoney(totalBudgeted, currency)}
                </div>
              </div>
              <div className="px-2 sm:px-4">
                <div className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Spent ({overallPct}%)
                </div>
                <div
                  className={`text-sm sm:text-xl font-bold font-mono-num mt-0.5 truncate ${
                    totalBudgetSpent > totalBudgeted ? 'text-[var(--danger)]' : 'text-[var(--text)]'
                  }`}
                >
                  {formatMoney(totalBudgetSpent, currency)}
                </div>
              </div>
              <div className="ps-2 sm:ps-4">
                <div className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {totalRemaining >= 0 ? 'Safe / Day' : 'Over Budget'}
                </div>
                <div
                  className={`text-sm sm:text-xl font-bold font-mono-num mt-0.5 truncate ${
                    totalRemaining >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
                  }`}
                >
                  {totalRemaining >= 0
                    ? `${formatMoney(dailyAllowance, currency)}/d`
                    : formatMoney(Math.abs(totalRemaining), currency)}
                </div>
              </div>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[var(--surface-elevated)] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  totalBudgetSpent > totalBudgeted
                    ? 'bg-[var(--danger)]'
                    : overallPct >= 80
                      ? 'bg-[var(--warning)]'
                      : 'bg-[var(--primary)]'
                }`}
                style={{ width: `${overallPct}%` }}
              />
            </div>
          </div>
        )}

        {activeBudgets.length === 0 ? (
          <FinancialCard>
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-[var(--text-muted)]">
                No monthly budgets set yet. Set a limit on categories like Groceries or Rent to get alerts.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {unbudgetedTopCats.length > 0 && (
                  <Button size="sm" variant="secondary" onClick={() => void handleAutoSuggestBudgets()}>
                    <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" />
                    Auto-Suggest from Spending
                  </Button>
                )}
                <Button size="sm" onClick={() => openNewBudgetModal()}>
                  <Plus className="w-3.5 h-3.5" />
                  Set First Budget
                </Button>
              </div>
            </div>
          </FinancialCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {activeBudgets.map((b) => {
              const spent = summary.expenseByCat.get(b.category) || 0;
              const rawPct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
              const pct = Math.min(100, rawPct);
              const over = spent > b.monthlyLimit;
              return (
                <FinancialCard key={b.id}>
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryFilter(b.category);
                        setPreset('this_month');
                        navigate('/transactions');
                      }}
                      title={`View ${b.category} transactions`}
                      className="flex items-center gap-2.5 min-w-0 text-left hover:text-[var(--primary)] transition-colors"
                    >
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          over
                            ? 'bg-red-500/12 text-[var(--danger)]'
                            : rawPct >= 80
                              ? 'bg-amber-500/12 text-[var(--warning)]'
                              : 'bg-[var(--primary-soft)] text-[var(--primary)]'
                        }`}
                      >
                        <CategoryIcon category={b.category} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[var(--text)] truncate">
                          {b.category}
                        </div>
                        <div
                          className={`text-xs font-bold font-mono-num mt-0.5 ${
                            over ? 'text-[var(--danger)]' : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {formatMoney(spent, currency)} / {formatMoney(b.monthlyLimit, currency)}{' '}
                          <span className="opacity-80">({rawPct}%)</span>
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          over
                            ? 'bg-red-500/15 text-[var(--danger)]'
                            : rawPct >= 80
                              ? 'bg-amber-500/15 text-[var(--warning)]'
                              : 'bg-emerald-500/15 text-[var(--success)]'
                        }`}
                      >
                        {over ? 'Over' : rawPct >= 80 ? 'Alert' : 'OK'}
                      </span>
                      <button
                        type="button"
                        title="Edit Budget"
                        onClick={() => openNewBudgetModal(b.category, b.monthlyLimit)}
                        className="p-1.5 rounded-lg hover:bg-[var(--surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text)]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete Budget"
                        onClick={async () => {
                          const binItem = moveToRecycleBin({
                            kind: 'budget',
                            label: `${b.category} Budget`,
                            summary: `Limit ${formatMoney(b.monthlyLimit, currency)} · ${b.month}`,
                            data: b,
                          });
                          setRecycleBinItems(listRecycleBin());
                          await db.personalBudgets.delete(b.id);
                          await refresh();
                          showToast(`Moved ${b.category} budget to Recycle Bin`, binItem);
                        }}
                        className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--text-muted)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[var(--border)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${over ? 'bg-[var(--danger)]' : rawPct >= 80 ? 'bg-[var(--warning)]' : 'bg-[var(--primary)]'
                        }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] mt-2.5">
                    <span className="truncate">
                      {over
                        ? `Over budget by ${formatMoney(spent - b.monthlyLimit, currency)}`
                        : `${formatMoney(b.monthlyLimit - spent, currency)} left · ~${formatMoney(Math.round((b.monthlyLimit - spent) / daysLeft), currency)}/d`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryFilter(b.category);
                        setPreset('this_month');
                        navigate('/transactions');
                      }}
                      className="text-[11px] font-semibold text-[var(--primary)] hover:underline shrink-0"
                    >
                      View entries →
                    </button>
                  </div>
                </FinancialCard>
              );
            })}
          </div>
        )}
        {modals}
      </div>
    );
  }

  if (section === 'goals') {
    const totalGoalsSaved = personalGoals.reduce((s, g) => s + g.savedAmount, 0);
    const totalGoalsTarget = personalGoals.reduce((s, g) => s + g.targetAmount, 0);
    const openLent = personalDebts
      .filter((d) => d.status !== 'settled' && d.direction === 'lent')
      .reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0);
    const openBorrowed = personalDebts
      .filter((d) => d.status !== 'settled' && d.direction === 'borrowed')
      .reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0);

    return (
      <div className="space-y-4 sm:space-y-5">
        {/* Mobile Goals & IOUs Header (< sm) */}
        <div className="sm:hidden flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">
              <Target className="w-3 h-3 shrink-0" />
              <span>Reserves &amp; Loans</span>
            </div>
            <h1 className="font-display text-xl font-bold text-[var(--text)] tracking-tight truncate">
              Goals &amp; IOUs
            </h1>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDebtOpen(true)}
              className="h-9 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold text-[var(--text)] inline-flex items-center gap-1 shadow-xs active:scale-95 transition-transform"
            >
              <Plus className="w-3.5 h-3.5 text-[var(--warning)]" />
              IOU
            </button>
            <button
              type="button"
              onClick={() => setGoalOpen(true)}
              className="h-9 px-3 rounded-xl bg-[var(--primary)] text-white text-xs font-bold inline-flex items-center gap-1 shadow-xs active:scale-95 transition-transform"
            >
              <Target className="w-3.5 h-3.5" />
              New Goal
            </button>
          </div>
        </div>

        <div className="hidden sm:block">
          <PageHeader
            title="Savings Goals & Personal IOUs"
            subtitle="Track reserve targets and money lent or borrowed"
            actions={
              <>
                <Button variant="secondary" onClick={() => setDebtOpen(true)}>
                  <Plus className="w-4 h-4" />
                  Add IOU / Loan
                </Button>
                <Button onClick={() => setGoalOpen(true)}>
                  <Target className="w-4 h-4" />
                  New Goal
                </Button>
              </>
            }
          />
        </div>

        {/* Goals & IOUs Summary Bento Strip */}
        <div
          className="grid grid-cols-3 divide-x divide-[var(--border)] rounded-3xl sm:rounded-2xl border border-[var(--border)] p-3.5 sm:p-4 shadow-xs"
          style={{
            background:
              'linear-gradient(135deg, color-mix(in srgb, var(--primary) 8%, var(--surface)), var(--surface))',
          }}
        >
          <div className="pe-2 sm:pe-4">
            <div className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Goals Saved
            </div>
            <div className="text-sm sm:text-lg font-bold font-mono-num text-[var(--primary)] mt-0.5 truncate">
              {formatMoney(totalGoalsSaved, currency)}
            </div>
            {totalGoalsTarget > 0 && (
              <div className="text-[10px] text-[var(--text-muted)] truncate">
                of {formatMoney(totalGoalsTarget, currency)}
              </div>
            )}
          </div>
          <div className="px-2 sm:px-4">
            <div className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Owed to You
            </div>
            <div className="text-sm sm:text-lg font-bold font-mono-num text-[var(--success)] mt-0.5 truncate">
              +{formatMoney(openLent, currency)}
            </div>
          </div>
          <div className="ps-2 sm:ps-4">
            <div className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              You Owe
            </div>
            <div className="text-sm sm:text-lg font-bold font-mono-num text-[var(--danger)] mt-0.5 truncate">
              -{formatMoney(openBorrowed, currency)}
            </div>
          </div>
        </div>

        {/* Mobile Segmented Switcher for Goals vs IOUs */}
        <div className="sm:hidden grid grid-cols-2 p-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xs">
          <button
            type="button"
            onClick={() => setMobileGoalsTab('goals')}
            className={`py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              mobileGoalsTab === 'goals'
                ? 'bg-[var(--primary)] text-white shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            Goals ({personalGoals.length})
          </button>
          <button
            type="button"
            onClick={() => setMobileGoalsTab('ious')}
            className={`py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              mobileGoalsTab === 'ious'
                ? 'bg-[var(--primary)] text-white shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <HandHeart className="w-3.5 h-3.5" />
            IOUs ({personalDebts.length})
          </button>
        </div>

        <div className={mobileGoalsTab === 'goals' ? 'block' : 'hidden sm:block'}>
        {personalGoals.length === 0 ? (
          <FinancialCard>
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-[var(--text-muted)]">
                No savings goals yet. Create a goal for emergencies, travel, or business reserves.
              </p>
              <Button size="sm" onClick={() => setGoalOpen(true)}>
                <Target className="w-3.5 h-3.5" />
                Create First Goal
              </Button>
            </div>
          </FinancialCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {personalGoals.map((g) => {
              const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100)) : 0;
              const remainingGoal = Math.max(0, g.targetAmount - g.savedAmount);
              const completed = remainingGoal === 0 && g.targetAmount > 0;
              let paceHint: string | null = null;
              if (!completed && g.deadline) {
                const msLeft = new Date(g.deadline).getTime() - Date.now();
                const monthsLeft = Math.max(1, Math.ceil(msLeft / (1000 * 60 * 60 * 24 * 30)));
                paceHint = `Save ~${formatMoney(Math.round(remainingGoal / monthsLeft), currency)}/mo`;
              }
              return (
                <FinancialCard
                  key={g.id}
                  title={g.name}
                  subtitle={
                    completed
                      ? 'Target reached!'
                      : g.deadline
                        ? `Target date: ${formatDisplayDate(g.deadline)}${paceHint ? ` · ${paceHint}` : ''}`
                        : `${formatMoney(remainingGoal, currency)} remaining`
                  }
                  action={
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setContributingGoal(g);
                          setGoalContribAmt('100');
                        }}
                      >
                        <PiggyBank className="w-3.5 h-3.5 text-[var(--primary)]" />
                        Add
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          const binItem = moveToRecycleBin({
                            kind: 'goal',
                            label: g.name,
                            summary: `${formatMoney(g.savedAmount, currency)} / ${formatMoney(g.targetAmount, currency)}`,
                            data: g,
                          });
                          setRecycleBinItems(listRecycleBin());
                          await db.personalGoals.delete(g.id);
                          await refresh();
                          showToast(`Moved "${g.name}" to Recycle Bin`, binItem);
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      </Button>
                    </div>
                  }
                >
                  <div className="flex justify-between text-xs mb-2">
                    <span className="font-semibold tabular-nums">
                      {formatMoney(g.savedAmount, currency)} saved
                    </span>
                    <span
                      className={`tabular-nums font-semibold ${
                        completed ? 'text-[var(--success)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      Goal: {formatMoney(g.targetAmount, currency)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[var(--border)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        completed ? 'bg-[var(--success)]' : 'bg-[var(--primary)]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </FinancialCard>
              );
            })}
          </div>
        )}
        </div>

        <div className={mobileGoalsTab === 'ious' ? 'block' : 'hidden sm:block'}>
        <FinancialCard title="Personal Debts & IOUs (Lent vs Borrowed)">
          {personalDebts.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-6 text-center">No IOUs recorded.</p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {personalDebts.map((d) => {
                const rem = Math.max(0, d.amount - d.paidAmount);
                const overdue = d.status === 'open' && Boolean(d.dueDate && d.dueDate < today);
                return (
                  <div key={d.id} className="py-3 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${d.direction === 'lent'
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                            }`}
                        >
                          {d.direction === 'lent' ? 'Lent' : 'Borrowed'}
                        </span>
                        <span className="font-semibold text-sm truncate">{d.personName}</span>
                        {overdue && (
                          <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-[var(--danger)] text-[10px] font-bold uppercase">
                            Overdue
                          </span>
                        )}
                        {d.status === 'settled' && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-[var(--success)] text-[10px] font-bold uppercase">
                            Settled
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] mt-0.5">
                        Total {formatMoney(d.amount, currency)} • Paid {formatMoney(d.paidAmount, currency)}
                        {d.dueDate ? ` • Due ${formatDisplayDate(d.dueDate)}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-bold tabular-nums text-sm me-1">
                        {formatMoney(rem, currency)}
                      </span>
                      {d.status === 'open' && (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Share IOU Reminder"
                            onClick={async () => {
                              const msg =
                                d.direction === 'lent'
                                  ? `Hi ${d.personName}, friendly reminder of the remaining balance ${formatMoney(rem, currency)} (Total ${formatMoney(d.amount, currency)}, Paid ${formatMoney(d.paidAmount, currency)}). — Hisaably`
                                  : `IOU note with ${d.personName}: remaining to pay ${formatMoney(rem, currency)} (Total ${formatMoney(d.amount, currency)}, Paid ${formatMoney(d.paidAmount, currency)}). — Hisaably`;
                              const res = await shareDocument(`Hisaably IOU — ${d.personName}`, msg);
                              showToast(res === 'shared' ? 'Reminder shared' : 'Reminder copied');
                            }}
                          >
                            <Share2 className="w-3.5 h-3.5 text-[var(--primary)]" />
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setPayingDebt(d);
                              setDebtPayAmt(String(fromMinorUnits(rem, currency)));
                              setDebtPayAccId(accounts[0]?.id || '');
                            }}
                          >
                            Pay / Settle
                          </Button>
                        </>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          const binItem = moveToRecycleBin({
                            kind: 'debt',
                            label: d.personName,
                            summary: `${d.direction === 'lent' ? 'Lent' : 'Borrowed'} ${formatMoney(d.amount, currency)}`,
                            data: d,
                          });
                          setRecycleBinItems(listRecycleBin());
                          await db.personalDebts.delete(d.id);
                          await refresh();
                          showToast(`Moved "${d.personName}" IOU to Recycle Bin`, binItem);
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </FinancialCard>
        </div>
        {modals}
      </div>
    );
  }

  if (section === 'analytics') {
    const rRange =
      reportPreset === 'custom'
        ? { from: reportCustomFrom, to: reportCustomTo }
        : getPresetDateRange(reportPreset);
    let rIncome = 0;
    let rExpense = 0;
    let rEntryCount = 0;
    let largestIncomeTx: PersonalTransaction | null = null;
    let largestExpenseTx: PersonalTransaction | null = null;
    const rIncomeMap = new Map<string, { amount: number; count: number }>();
    const rExpenseMap = new Map<string, { amount: number; count: number }>();
    const rWalletMap = new Map<string, { name: string; cashIn: number; cashOut: number }>();

    for (const tx of scopedTransactions) {
      if (tx.date < rRange.from || tx.date > rRange.to) continue;
      rEntryCount += 1;

      const walletStat = rWalletMap.get(tx.accountId) || {
        name: tx.accountName,
        cashIn: 0,
        cashOut: 0,
      };

      if (tx.kind === 'income') {
        rIncome += tx.amount;
        const prev = rIncomeMap.get(tx.category) || { amount: 0, count: 0 };
        rIncomeMap.set(tx.category, { amount: prev.amount + tx.amount, count: prev.count + 1 });
        walletStat.cashIn += tx.amount;
        if (!largestIncomeTx || tx.amount > largestIncomeTx.amount) largestIncomeTx = tx;
      } else if (tx.kind === 'expense') {
        rExpense += tx.amount;
        const prev = rExpenseMap.get(tx.category) || { amount: 0, count: 0 };
        rExpenseMap.set(tx.category, { amount: prev.amount + tx.amount, count: prev.count + 1 });
        walletStat.cashOut += tx.amount;
        if (!largestExpenseTx || tx.amount > largestExpenseTx.amount) largestExpenseTx = tx;
      }
      rWalletMap.set(tx.accountId, walletStat);
    }

    const rSavings = rIncome - rExpense;
    const rSavingsRate = rIncome > 0 ? Math.round((rSavings / rIncome) * 100) : 0;
    const fromMs = Date.parse(`${rRange.from}T00:00:00`);
    const toMs = Date.parse(`${rRange.to}T00:00:00`);
    const effectiveDays =
      Number.isFinite(fromMs) && Number.isFinite(toMs) && reportPreset !== 'all'
        ? Math.max(1, Math.round((Math.min(toMs, Date.now()) - fromMs) / 86400000) + 1)
        : Math.max(1, new Set(scopedTransactions.filter((t) => t.date >= rRange.from && t.date <= rRange.to).map((t) => t.date)).size);
    const avgDailyIncome = Math.round(rIncome / effectiveDays);
    const avgDailyExpense = Math.round(rExpense / effectiveDays);
    const incomeList = Array.from(rIncomeMap.entries()).sort((a, b) => b[1].amount - a[1].amount);
    const expenseList = Array.from(rExpenseMap.entries()).sort((a, b) => b[1].amount - a[1].amount);
    const walletList = Array.from(rWalletMap.values()).sort(
      (a, b) => b.cashIn + b.cashOut - (a.cashIn + a.cashOut)
    );
    const rSegments = expenseList.slice(0, 6).map(([label, stat], idx) => ({
      label,
      value: stat.amount,
      color: SPEND_COLORS[idx % SPEND_COLORS.length],
    }));
    const rIncomeSegments = incomeList.slice(0, 6).map(([label, stat], idx) => ({
      label,
      value: stat.amount,
      color: SPEND_COLORS[(idx + 2) % SPEND_COLORS.length],
    }));

    // 6-Month Cash Flow Trend for active book
    const rMonthlyTrend = Array.from({ length: 6 }).map((_, idx) => {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - (5 - idx));
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      let inc = 0;
      let exp = 0;
      for (const tx of scopedTransactions) {
        if (!tx.date.startsWith(ym)) continue;
        if (tx.kind === 'income') inc += tx.amount;
        else if (tx.kind === 'expense') exp += tx.amount;
      }
      return {
        label: d.toLocaleDateString('en-US', { month: 'short' }),
        primary: inc,
        secondary: exp,
      };
    });

    const openReportAskAi = () => {
      const topInc = incomeList[0];
      const topExp = expenseList[0];
      const periodLabel = reportPreset.replace(/_/g, ' ');
      const autoPrompt = `Analyze my ${periodLabel} Income & Expense report (${formatDisplayDate(rRange.from)} to ${formatDisplayDate(rRange.to)}): Income ${formatMoney(rIncome, currency)}, Expenses ${formatMoney(rExpense, currency)}, Net ${formatMoney(rIncome - rExpense, currency, { showSign: true })}${topInc ? `, Top Income: ${topInc[0]} (${formatMoney(topInc[1].amount, currency)})` : ''}${topExp ? `, Top Expense: ${topExp[0]} (${formatMoney(topExp[1].amount, currency)})` : ''}. Give me insights, trend comparison, and 2 actionable recommendations.`;
      navigate('/ai', { state: { autoPrompt } });
    };

    const exportReportCsv = () =>
      exportToCSV(
        'Hisaably_Report',
        ['Type', 'Category', 'Entries', 'Amount'],
        [
          ...incomeList.map(([cat, s]) => [
            'Income',
            cat,
            s.count,
            fromMinorUnits(s.amount, currency),
          ]),
          ...expenseList.map(([cat, s]) => [
            'Expense',
            cat,
            s.count,
            fromMinorUnits(s.amount, currency),
          ]),
        ]
      );

    const shareReportSummary = async () => {
      const topExp = expenseList[0];
      const summaryLines = [
        `Hisaably Report (${activeBook ? activeBook.name : 'All Cashbooks'})`,
        `Period: ${formatDisplayDate(rRange.from)} – ${formatDisplayDate(rRange.to)}`,
        `Cash In: +${formatMoney(rIncome, currency)}`,
        `Cash Out: -${formatMoney(rExpense, currency)}`,
        `Net Flow: ${formatMoney(rIncome - rExpense, currency, { showSign: true })}`,
        `Savings Rate: ${rSavingsRate}%`,
        ...(topExp ? [`Top Expense: ${topExp[0]} (${formatMoney(topExp[1].amount, currency)})`] : []),
      ];
      const res = await shareDocument('Hisaably Financial Report', summaryLines.join('\n'));
      showToast(res === 'shared' ? 'Report shared' : 'Report summary copied');
    };

    return (
      <div className="space-y-4 sm:space-y-5">
        {/* Mobile & Tablet Reports Header (< lg) */}
        <div className="lg:hidden space-y-2.5 no-print">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--primary)] truncate">
                <BookOpen className="w-3 h-3 shrink-0" />
                <span className="truncate">{activeBook ? activeBook.name : 'All Cashbooks'}</span>
              </div>
              <h1 className="font-display text-xl font-bold text-[var(--text)] tracking-tight truncate">
                Reports
              </h1>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={openReportAskAi}
                className="h-9 px-2.5 rounded-xl bg-[var(--primary)] text-white text-xs font-bold inline-flex items-center gap-1 shadow-xs active:scale-95 transition-transform"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Ask AI
              </button>
              <button
                type="button"
                onClick={exportReportCsv}
                aria-label="Export CSV"
                className="w-9 h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] inline-flex items-center justify-center shadow-xs active:scale-95 transition-transform"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={shareReportSummary}
                aria-label="Share Report"
                className="w-9 h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] inline-flex items-center justify-center shadow-xs active:scale-95 transition-transform"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => triggerPrintPDF(`Hisaably_Report_${reportPreset}`)}
                aria-label="Print Report"
                className="w-9 h-9 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] inline-flex items-center justify-center shadow-xs active:scale-95 transition-transform"
              >
                <Printer className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(['this_week', 'this_month', 'last_month', 'all', 'custom'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setReportPreset(p)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border capitalize transition-colors ${reportPreset === p
                  ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-xs'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)]'
                  }`}
              >
                {p.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        </div>

        <div className="hidden lg:block">
          <PageHeader
            title={activeBook ? `${activeBook.name} — Reports` : 'All Cashbooks — Reports'}
            subtitle={`${rEntryCount} entries in selected period`}
            actions={
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xs">
                  {(['this_week', 'this_month', 'last_month', 'all', 'custom'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setReportPreset(p)}
                      className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition-colors ${reportPreset === p
                        ? 'bg-[var(--primary)] text-white shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                        }`}
                    >
                      {p.replace(/_/g, ' ')}
                    </button>
                  ))}
                </div>
                <div className="inline-flex items-center gap-1.5 shrink-0">
                  <Button size="sm" onClick={openReportAskAi}>
                    <Sparkles className="w-3.5 h-3.5" />
                    Ask AI
                  </Button>
                  <Button size="sm" variant="secondary" onClick={exportReportCsv}>
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={shareReportSummary}
                    aria-label="Share Report"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => triggerPrintPDF(`Hisaably_Report_${reportPreset}`)}
                    aria-label="Print Report"
                  >
                    <Printer className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            }
          />
        </div>

        <div className="print-container space-y-4 sm:space-y-5">
          <div className="hidden print-only border-b border-black/20 pb-2 mb-2">
            <div className="text-lg font-bold">
              Hisaably — {activeBook ? activeBook.name : 'All Cashbooks'} Financial Report
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              Period: {formatDisplayDate(rRange.from)} – {formatDisplayDate(rRange.to)} · Generated{' '}
              {formatDisplayDate(today)}
            </div>
          </div>

          {reportPreset === 'custom' && (
            <div className="no-print flex flex-wrap items-center gap-2 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xs">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Custom Period:</span>
              <input
                type="date"
                aria-label="Report start date"
                value={reportCustomFrom}
                onChange={(e) => setReportCustomFrom(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-xs text-[var(--text)]"
              />
              <span className="text-xs text-[var(--text-muted)]">to</span>
              <input
                type="date"
                aria-label="Report end date"
                value={reportCustomTo}
                onChange={(e) => setReportCustomTo(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-xs text-[var(--text)]"
              />
            </div>
          )}

          {/* Mobile Reports Hero Card + Segmented Tab Switcher (< sm) */}
          <div className="sm:hidden space-y-3 no-print">
            <div
              className="rounded-3xl border border-[var(--primary)]/25 p-4 shadow-sm space-y-3"
              style={{
                background:
                  'radial-gradient(circle at top right, color-mix(in srgb, var(--primary) 20%, transparent), transparent 60%), linear-gradient(155deg, color-mix(in srgb, var(--primary) 12%, var(--surface)), var(--surface) 70%)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Net Period Flow
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--surface)]/85 border border-[var(--border)] text-[10px] font-bold text-[var(--primary)] tabular-nums">
                  {rSavingsRate}% saved · {rEntryCount} {rEntryCount === 1 ? 'entry' : 'entries'}
                </span>
              </div>
              <div
                className={`text-[30px] leading-tight font-bold font-mono-num tracking-tight ${
                  rSavings >= 0 ? 'text-[var(--text)]' : 'text-[var(--danger)]'
                }`}
              >
                {formatMoney(rSavings, currency, { showSign: true })}
              </div>
              {(() => {
                const totalFlow = rIncome + rExpense;
                const inPct = totalFlow > 0 ? Math.round((rIncome / totalFlow) * 100) : 50;
                const outPct = totalFlow > 0 ? 100 - inPct : 50;
                return totalFlow > 0 ? (
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-[var(--border)]/70 overflow-hidden flex">
                      <div
                        className="h-full bg-[var(--success)] transition-all duration-300"
                        style={{ width: `${inPct}%` }}
                      />
                      <div
                        className="h-full bg-[var(--danger)] transition-all duration-300"
                        style={{ width: `${outPct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] font-semibold text-[var(--text-muted)] tabular-nums">
                      <span className="text-[var(--success)]">{inPct}% Inflow</span>
                      <span className="text-[var(--danger)]">{outPct}% Outflow</span>
                    </div>
                  </div>
                ) : null;
              })()}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/85">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Cash In
                  </div>
                  <div className="text-sm font-bold font-mono-num text-[var(--success)] mt-0.5 truncate">
                    +{formatMoney(rIncome, currency)}
                  </div>
                </div>
                <div className="p-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/85">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Cash Out
                  </div>
                  <div className="text-sm font-bold font-mono-num text-[var(--danger)] mt-0.5 truncate">
                    -{formatMoney(rExpense, currency)}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 p-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xs">
              {([
                { id: 'overview', label: 'Overview' },
                { id: 'categories', label: 'Categories' },
                { id: 'wallets', label: 'Wallets' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMobileReportTab(tab.id)}
                  className={`py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    mobileReportTab === tab.id
                      ? 'bg-[var(--primary)] text-white shadow-xs'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="hidden sm:grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 sm:p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-secondary)]">Period Income</span>
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-emerald-500/12 text-[var(--success)] flex items-center justify-center shrink-0">
                  <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </span>
              </div>
              <div className="text-lg sm:text-2xl font-bold font-mono-num tracking-tight text-[var(--success)] mt-2 truncate">
                +{formatMoney(rIncome, currency)}
              </div>
              <div className="text-[10px] sm:text-[11px] text-[var(--text-muted)] mt-0.5">
                {incomeList.length} {incomeList.length === 1 ? 'source' : 'sources'}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 sm:p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-secondary)]">Period Expenses</span>
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-red-500/12 text-[var(--danger)] flex items-center justify-center shrink-0">
                  <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </span>
              </div>
              <div className="text-lg sm:text-2xl font-bold font-mono-num tracking-tight text-[var(--danger)] mt-2 truncate">
                -{formatMoney(rExpense, currency)}
              </div>
              <div className="text-[10px] sm:text-[11px] text-[var(--text-muted)] mt-0.5">
                {expenseList.length} {expenseList.length === 1 ? 'category' : 'categories'}
              </div>
            </div>

            <div
              className="rounded-2xl border border-[var(--primary)]/30 p-3.5 sm:p-4 shadow-xs"
              style={{
                background:
                  'linear-gradient(145deg, color-mix(in srgb, var(--primary) 14%, var(--surface)), var(--surface))',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-secondary)]">Net Savings</span>
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[var(--primary)] text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </span>
              </div>
              <div
                className={`text-lg sm:text-2xl font-bold font-mono-num tracking-tight mt-2 truncate ${
                  rSavings >= 0 ? 'text-[var(--text)]' : 'text-[var(--danger)]'
                }`}
              >
                {formatMoney(rSavings, currency, { showSign: true })}
              </div>
              <div className="text-[10px] sm:text-[11px] font-medium text-[var(--primary)] mt-0.5">
                {rEntryCount} entries in period
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 sm:p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-secondary)]">Savings Rate</span>
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-amber-500/12 text-[var(--warning)] flex items-center justify-center shrink-0">
                  <PiggyBank className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </span>
              </div>
              <div className="text-lg sm:text-2xl font-bold font-mono-num tracking-tight text-[var(--text)] mt-2 truncate">
                {rSavingsRate}%
              </div>
              <div className="text-[10px] sm:text-[11px] text-[var(--text-muted)] mt-0.5">
                {rSavingsRate >= 20 ? 'Strong savings pace' : rIncome > 0 ? 'Room to optimize' : 'No income yet'}
              </div>
            </div>
          </div>

          <div className={`${mobileReportTab === 'overview' ? 'grid' : 'hidden sm:grid'} grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3`}>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Avg Daily Income
              </div>
              <div className="text-sm sm:text-base font-bold font-mono-num text-[var(--success)] mt-0.5 truncate">
                +{formatMoney(avgDailyIncome, currency)}
              </div>
              <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                Over {effectiveDays} {effectiveDays === 1 ? 'day' : 'days'}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Avg Daily Spend
              </div>
              <div className="text-sm sm:text-base font-bold font-mono-num text-[var(--danger)] mt-0.5 truncate">
                -{formatMoney(avgDailyExpense, currency)}
              </div>
              <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                Over {effectiveDays} {effectiveDays === 1 ? 'day' : 'days'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!largestIncomeTx) return;
                setKindFilter('income');
                setCategoryFilter(largestIncomeTx.category);
                navigate('/transactions');
              }}
              className="text-start rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xs hover:border-[var(--success)]/40 transition-colors"
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Largest Income
              </div>
              <div className="text-sm sm:text-base font-bold font-mono-num text-[var(--success)] mt-0.5 truncate">
                {largestIncomeTx ? `+${formatMoney(largestIncomeTx.amount, currency)}` : '—'}
              </div>
              <div className="text-[10px] text-[var(--text-muted)] mt-0.5 truncate">
                {largestIncomeTx ? `${largestIncomeTx.title} · ${largestIncomeTx.date}` : 'No income yet'}
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!largestExpenseTx) return;
                setKindFilter('expense');
                setCategoryFilter(largestExpenseTx.category);
                navigate('/transactions');
              }}
              className="text-start rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xs hover:border-[var(--danger)]/40 transition-colors"
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Largest Expense
              </div>
              <div className="text-sm sm:text-base font-bold font-mono-num text-[var(--danger)] mt-0.5 truncate">
                {largestExpenseTx ? `-${formatMoney(largestExpenseTx.amount, currency)}` : '—'}
              </div>
              <div className="text-[10px] text-[var(--text-muted)] mt-0.5 truncate">
                {largestExpenseTx ? `${largestExpenseTx.title} · ${largestExpenseTx.date}` : 'No expenses yet'}
              </div>
            </button>
          </div>

          <div className={`${mobileReportTab === 'overview' ? 'grid' : 'hidden sm:grid'} grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5`}>
            <FinancialCard title="6-Month Cash Flow" subtitle="Monthly income vs expenses">
              <TrendChart data={rMonthlyTrend} currency={currency} />
            </FinancialCard>

            <FinancialCard
              title={reportDonutMode === 'expense' ? 'Spending Distribution' : 'Income Distribution'}
              subtitle={reportDonutMode === 'expense' ? 'Top expense categories' : 'Top income sources'}
              action={
                <div className="no-print inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/70 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setReportDonutMode('expense')}
                    className={`px-2 py-0.5 rounded-md transition-colors ${
                      reportDonutMode === 'expense'
                        ? 'bg-[var(--danger)] text-white'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                    }`}
                  >
                    Expenses
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportDonutMode('income')}
                    className={`px-2 py-0.5 rounded-md transition-colors ${
                      reportDonutMode === 'income'
                        ? 'bg-[var(--success)] text-white'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                    }`}
                  >
                    Income
                  </button>
                </div>
              }
            >
              <DonutChart
                segments={reportDonutMode === 'expense' ? rSegments : rIncomeSegments}
                currency={currency}
                centerLabel={reportDonutMode === 'expense' ? 'Spent' : 'Earned'}
                centerValue={formatMoney(reportDonutMode === 'expense' ? rExpense : rIncome, currency, {
                  compact: true,
                })}
              />
            </FinancialCard>
          </div>

          <div className={`${mobileReportTab === 'categories' ? 'grid' : 'hidden sm:grid'} grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5`}>
            <FinancialCard title="Income by Source">
              {incomeList.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)] py-4 text-center">
                  No income recorded in this period.
                </p>
              ) : (
                <div className="space-y-3">
                  {incomeList.map(([cat, stat]) => {
                    const pct = rIncome > 0 ? Math.round((stat.amount / rIncome) * 100) : 0;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setKindFilter('income');
                          setCategoryFilter(cat);
                          navigate('/transactions');
                        }}
                        className="w-full text-start space-y-1 p-1.5 -mx-1.5 rounded-lg hover:bg-[var(--surface-elevated)]/70 transition-colors"
                      >
                        <div className="flex items-center justify-between text-xs sm:text-sm gap-2">
                          <span className="flex items-center gap-2 min-w-0 font-medium">
                            <CategoryIcon category={cat} className="w-3.5 h-3.5 text-[var(--success)] shrink-0" />
                            <span className="truncate">{cat}</span>
                            <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                              ({stat.count})
                            </span>
                          </span>
                          <span className="font-bold tabular-nums text-[var(--success)] shrink-0">
                            {formatMoney(stat.amount, currency)}{' '}
                            <span className="text-[11px] font-normal text-[var(--text-muted)]">
                              ({pct}%)
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[var(--border)]/60 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--success)] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </FinancialCard>

            <FinancialCard title="Expenses by Category">
              {expenseList.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)] py-4 text-center">
                  No expenses recorded in this period.
                </p>
              ) : (
                <div className="space-y-3">
                  {expenseList.map(([cat, stat]) => {
                    const pct = rExpense > 0 ? Math.round((stat.amount / rExpense) * 100) : 0;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setKindFilter('expense');
                          setCategoryFilter(cat);
                          navigate('/transactions');
                        }}
                        className="w-full text-start space-y-1 p-1.5 -mx-1.5 rounded-lg hover:bg-[var(--surface-elevated)]/70 transition-colors"
                      >
                        <div className="flex items-center justify-between text-xs sm:text-sm gap-2">
                          <span className="flex items-center gap-2 min-w-0 font-medium">
                            <CategoryIcon category={cat} className="w-3.5 h-3.5 text-[var(--danger)] shrink-0" />
                            <span className="truncate">{cat}</span>
                            <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                              ({stat.count})
                            </span>
                          </span>
                          <span className="font-bold tabular-nums text-[var(--danger)] shrink-0">
                            {formatMoney(stat.amount, currency)}{' '}
                            <span className="text-[11px] font-normal text-[var(--text-muted)]">
                              ({pct}%)
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[var(--border)]/60 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--danger)] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </FinancialCard>
          </div>

          {walletList.length > 0 && (
            <div className={mobileReportTab === 'wallets' ? 'block' : 'hidden sm:block'}>
              <FinancialCard title="Cash Flow by Wallet">
                <div className="divide-y divide-[var(--border)]">
                  {walletList.map((w) => {
                    const net = w.cashIn - w.cashOut;
                    return (
                      <div key={w.name} className="py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm">
                        <span className="font-medium flex items-center gap-2 min-w-0">
                          <Wallet className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                          <span className="truncate">{w.name}</span>
                        </span>
                        <div className="flex flex-col sm:flex-row sm:items-center items-end gap-0.5 sm:gap-3 tabular-nums shrink-0">
                          <div className="flex items-center gap-2.5">
                            <span className="text-[var(--success)]">+{formatMoney(w.cashIn, currency)}</span>
                            <span className="text-[var(--danger)]">-{formatMoney(w.cashOut, currency)}</span>
                          </div>
                          <span className={`font-bold text-[11px] sm:text-sm ${net >= 0 ? 'text-[var(--text)]' : 'text-[var(--danger)]'}`}>
                            Net: {formatMoney(net, currency, { showSign: true })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </FinancialCard>
            </div>
          )}
          {walletList.length === 0 && mobileReportTab === 'wallets' && (
            <div className="sm:hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center text-xs text-[var(--text-muted)]">
              No wallet activity recorded in this period.
            </div>
          )}
        </div>

        {/* Mobile & Tablet Bottom-Right Floating Action Button (+) */}
        {fabOpen && (
          <div
            className="lg:hidden fixed inset-0 z-20 bg-black/20 no-print"
            onClick={() => setFabOpen(false)}
          />
        )}
        <div className="lg:hidden fixed right-4 bottom-[calc(82px+env(safe-area-inset-bottom))] z-30 flex flex-col items-end gap-2 no-print">
          {fabOpen && (
            <div className="flex flex-col items-end gap-2 animate-fade-slide">
              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  openTxModal('income');
                }}
                className="inline-flex items-center gap-2 h-10 px-3.5 rounded-full bg-[var(--success)] text-white text-xs font-semibold shadow-md"
              >
                <Plus className="w-4 h-4" />
                Cash In (Income)
              </button>
              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  openTxModal('expense');
                }}
                className="inline-flex items-center gap-2 h-10 px-3.5 rounded-full bg-[var(--danger)] text-white text-xs font-semibold shadow-md"
              >
                <Plus className="w-4 h-4" />
                Cash Out (Expense)
              </button>
              <button
                type="button"
                onClick={() => {
                  setFabOpen(false);
                  openTxModal('transfer');
                }}
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] text-xs font-semibold shadow-md"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--primary)]" />
                Transfer
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setFabOpen((v) => !v)}
            aria-label={fabOpen ? 'Close quick add menu' : 'Add transaction'}
            className="w-13 h-13 rounded-full bg-[var(--primary)] text-white shadow-lg flex items-center justify-center transition-transform active:scale-95"
          >
            <Plus className={`w-6 h-6 transition-transform duration-200 ${fabOpen ? 'rotate-45' : ''}`} />
          </button>
        </div>
        {modals}
      </div>
    );
  }

  if (section === 'settings') {
    const displayName = firebaseUser?.displayName || user?.name || 'Personal Cashbook';
    const displayEmail = firebaseUser?.email || user?.email || 'Local offline profile';

    return (
      <div className="space-y-4 sm:space-y-5">
        <div className="hidden sm:block">
          <PageHeader
            title="Profile & Settings"
            subtitle="Your account profile, multi-books, cloud sync, themes, and backups"
          />
        </div>

        {/* Redesigned User Profile Hero Card */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden shadow-xs">
          {/* Soft themed gradient cover banner */}
          <div
            className="h-16 sm:h-24 relative"
            style={{
              background:
                'linear-gradient(135deg, color-mix(in srgb, var(--primary) 26%, var(--surface-elevated)), color-mix(in srgb, var(--primary) 10%, var(--surface)))',
            }}
          >
            <div className="absolute top-2.5 right-3 sm:top-4 sm:right-4 flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-semibold backdrop-blur-sm border ${firebaseUser
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-[var(--success)]'
                  : 'bg-[var(--surface)]/85 border-[var(--border)] text-[var(--text-secondary)]'
                  }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${firebaseUser ? 'bg-[var(--success)]' : 'bg-[var(--text-muted)]'
                    }`}
                />
                {firebaseUser ? 'Google Synced' : 'Local Profile'}
              </span>
            </div>
          </div>

          <div className="relative z-10 px-4 sm:px-6 pb-4 sm:pb-5">
            {/* Row 1: Overlapping Personal Cashbook Icon / Avatar + Edit Profile & Gmail Auth button */}
            <div className="flex items-end justify-between gap-2 -mt-8 sm:-mt-10">
              <ProfileAvatar
                firebaseUser={firebaseUser}
                name={displayName}
                fallbackMode="logo"
                className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl border-4 border-[var(--surface)] shadow-md shrink-0 bg-[var(--surface)]"
              />

              <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setEditingProfile((v) => !v)}
                  className="shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {editingProfile ? 'Close' : 'Edit Profile'}
                </Button>
                {firebaseUser ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setLogoutWarningMode('signout')}
                    disabled={authLoading}
                    className="shrink-0 text-[var(--danger)] hover:bg-red-500/10"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => void signInWithGoogle()}
                    disabled={authLoading}
                    className="shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Login Gmail
                  </Button>
                )}
              </div>
            </div>

            {/* Row 2: Name, Workspace & Email cleanly on solid card surface */}
            <div className="mt-2.5 min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--text)] truncate">
                {displayName}
              </h2>
              <div className="text-xs text-[var(--text-secondary)] break-all sm:truncate mt-0.5">
                {activeBusiness?.name || 'Hisaably Personal'} · {displayEmail}
              </div>
              {activeBusiness?.phone && (
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {activeBusiness.phone}
                </div>
              )}
            </div>

            {/* 4-Column Account Stats Bento */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 mt-4">
              <div className="p-3 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--border)] flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Cashbooks
                  </div>
                  <div className="text-sm font-bold font-mono-num text-[var(--text)]">
                    {cashBooks.length}
                  </div>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--border)] flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/12 text-[var(--success)] flex items-center justify-center shrink-0">
                  <Receipt className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Entries
                  </div>
                  <div className="text-sm font-bold font-mono-num text-[var(--text)]">
                    {personalTransactions.length}
                  </div>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--border)] flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-500/12 text-[var(--warning)] flex items-center justify-center shrink-0">
                  <Target className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Goals
                  </div>
                  <div className="text-sm font-bold font-mono-num text-[var(--text)]">
                    {personalGoals.length}
                  </div>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--border)] flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                  <Coins className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Currency
                  </div>
                  <div className="text-sm font-bold font-mono-num text-[var(--primary)]">
                    {currency}
                  </div>
                </div>
              </div>
            </div>

            {profileSavedMsg && (
              <div className="mt-3 p-2.5 rounded-xl bg-[var(--primary-soft)] text-xs font-semibold text-[var(--primary)] flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                {profileSavedMsg}
              </div>
            )}

            {editingProfile && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await updateUserProfile({
                    name: profileName,
                    businessName: profileBusinessName,
                    phone: profilePhone,
                  });
                  setEditingProfile(false);
                  setProfileSavedMsg('Profile updated.');
                  setTimeout(() => setProfileSavedMsg(null), 3000);
                }}
                className="mt-4 pt-4 border-t border-[var(--border)] space-y-3 animate-fade-slide"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      placeholder="e.g. Ibrahim Hassan"
                      className="w-full h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Workspace / Ledger Title
                    </label>
                    <input
                      type="text"
                      value={profileBusinessName}
                      onChange={(e) => setProfileBusinessName(e.target.value)}
                      placeholder="Hisaably Personal"
                      className="w-full h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      placeholder="+252 61 ..."
                      className="w-full h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-medium"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button size="sm" type="button" variant="secondary" onClick={() => setEditingProfile(false)}>
                    Cancel
                  </Button>
                  <Button size="sm" type="submit">
                    Save Profile
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Clean Settings Category Tabs (Smooth scroll on narrow phones, 5-column grid on sm+) */}
        <div
          role="tablist"
          aria-label="Settings sections"
          className="flex sm:grid sm:grid-cols-5 gap-1 p-1 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xs"
        >
          {(
            [
              { id: 'account', shortLabel: 'Account', label: 'Account & Security', icon: Cloud },
              { id: 'books', shortLabel: 'Books', label: 'Cashbooks', icon: BookOpen },
              { id: 'wallets', shortLabel: 'Wallets', label: 'Wallets & Sync', icon: Wallet },
              { id: 'appearance', shortLabel: 'Theme', label: 'Appearance', icon: Sparkles },
              { id: 'data', shortLabel: 'Backup', label: 'App & Backup', icon: ShieldCheck },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = settingsTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSettingsTab(tab.id)}
                className={`shrink-0 flex-1 min-w-[68px] sm:min-w-0 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 sm:py-0 sm:h-9 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[var(--primary)] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)]/70'
                }`}
              >
                <Icon className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="sm:hidden truncate max-w-full">{tab.shortLabel}</span>
                <span className="hidden sm:inline truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Account, Cloud Sync & Security */}
        {settingsTab === 'account' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 animate-fade-slide">
            {/* Firebase Google Login & Cloud Sync */}
            <FinancialCard
              title="Google Account & Cloud Sync"
              subtitle="Sync your cashbooks, wallets, budgets, and goals across all devices"
            >
              {authError && (
                <div className="mb-3 p-3 rounded-xl border border-[var(--danger)]/30 bg-red-500/10 text-xs text-[var(--danger)]">
                  {authError}
                </div>
              )}

              {firebaseUser ? (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/70">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                        <Cloud className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--text)]">Cloud Backup Active</div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          Last synced:{' '}
                          {lastCloudSyncAt ? new Date(lastCloudSyncAt).toLocaleString() : 'Not synced yet'}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${cloudSyncStatus === 'synced'
                        ? 'bg-emerald-500/15 text-[var(--success)]'
                        : cloudSyncStatus === 'syncing'
                          ? 'bg-amber-500/15 text-[var(--warning)]'
                          : cloudSyncStatus === 'error'
                            ? 'bg-red-500/15 text-[var(--danger)]'
                            : 'bg-[var(--surface)] text-[var(--text-muted)] border border-[var(--border)]'
                        }`}
                    >
                      {cloudSyncStatus === 'syncing'
                        ? 'Syncing...'
                        : cloudSyncStatus === 'synced'
                          ? 'Synced'
                          : cloudSyncStatus === 'error'
                            ? 'Sync Error'
                            : 'Ready'}
                    </span>
                  </div>

                  {cloudSyncError && (
                    <div className="p-3 rounded-xl border border-[var(--danger)]/30 bg-red-500/10 text-xs text-[var(--danger)]">
                      {cloudSyncError}
                    </div>
                  )}

                  <div className="space-y-2 pt-1">
                    <Button
                      size="sm"
                      onClick={() => void syncCloudNow()}
                      disabled={cloudSyncStatus === 'syncing'}
                      className="w-full"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}`}
                      />
                      Sync &amp; Merge Now
                    </Button>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void pushCloudNow()}
                        disabled={cloudSyncStatus === 'syncing'}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Push
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void pullCloudNow()}
                        disabled={cloudSyncStatus === 'syncing'}
                      >
                        <Download className="w-3.5 h-3.5" />
                        Pull
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setLogoutWarningMode('switch')}
                        disabled={authLoading || cloudSyncStatus === 'syncing'}
                      >
                        <Users className="w-3.5 h-3.5" />
                        Switch Account
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setLogoutWarningMode('signout')}
                        disabled={authLoading}
                        className="text-[var(--danger)] hover:bg-red-500/10"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign Out
                      </Button>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeleteAccountOpen(true)}
                      disabled={authLoading}
                      className="w-full text-[11px] text-[var(--danger)] hover:bg-red-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Account &amp; Cloud Data
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="p-3.5 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--border)] flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                      <Cloud className="w-4 h-4" />
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {isFirebaseReady
                        ? 'Sign in with Google to back up and sync your cashbooks, wallets, budgets, goals, and IOUs across phone and desktop.'
                        : 'Firebase environment variables are not configured.'}
                    </p>
                  </div>
                  <Button
                    onClick={() => void signInWithGoogle()}
                    disabled={!isFirebaseReady || authLoading}
                    className="w-full"
                  >
                    <Cloud className="w-4 h-4" />
                    {authLoading ? 'Connecting to Google...' : 'Continue with Google'}
                  </Button>
                </div>
              )}
            </FinancialCard>

            {/* App Security (4-Digit PIN Lock) */}
            <FinancialCard
              title="App Security (PIN Lock)"
              subtitle="Protect your cashbook on shared devices with a 4-digit PIN"
            >
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/70 text-xs">
                  <span className="flex items-center gap-2.5 font-semibold text-[var(--text)]">
                    <span className="w-8 h-8 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                      <Lock className="w-4 h-4" />
                    </span>
                    <span>{pinEnabled ? '4-Digit PIN Active' : 'PIN Lock Disabled'}</span>
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                      pinEnabled
                        ? 'bg-emerald-500/15 text-[var(--success)]'
                        : 'bg-[var(--surface)] text-[var(--text-muted)] border border-[var(--border)]'
                    }`}
                  >
                    {pinEnabled ? 'Protected' : 'Off'}
                  </span>
                </div>

                {pinMsg && (
                  <div className="p-2.5 rounded-xl bg-[var(--primary-soft)] text-xs font-semibold text-[var(--primary)]">
                    {pinMsg}
                  </div>
                )}

                {pinEnabled ? (
                  <div className="grid grid-cols-2 gap-2">
                    <Button size="sm" variant="secondary" onClick={() => lockAppNow()}>
                      <Lock className="w-3.5 h-3.5" />
                      Lock App Now
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        clearAppPin();
                        setPinEnabled(false);
                        setPinMsg('PIN lock disabled.');
                      }}
                    >
                      Disable PIN
                    </Button>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = pinInput.replace(/\D/g, '');
                      if (clean.length !== 4) {
                        setPinMsg('Please enter exactly 4 digits.');
                        return;
                      }
                      setAppPin(clean);
                      setPinEnabled(true);
                      setPinInput('');
                      setPinMsg('4-digit PIN enabled.');
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="••••"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      className="h-9 flex-1 max-w-[160px] px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm text-center font-mono-num tracking-[0.4em]"
                    />
                    <Button size="sm" type="submit">
                      Enable PIN
                    </Button>
                  </form>
                )}
              </div>
            </FinancialCard>

            {/* Daily Transaction Reminders */}
            <FinancialCard
              title="Daily Transaction Reminders"
              subtitle="Pretty daily check-in alerts so you never forget to log today's cash in or expenses"
              action={
                <button
                  type="button"
                  role="switch"
                  aria-checked={reminderSettings.enabled}
                  onClick={() => {
                    const next = saveDailyReminderSettings({ enabled: !reminderSettings.enabled });
                    setReminderSettings(next);
                  }}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    reminderSettings.enabled ? 'bg-[var(--primary)]' : 'bg-[var(--border)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      reminderSettings.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              }
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/70">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                      <BellRing className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--text)]">
                        {reminderSettings.enabled ? 'Daily Reminder Active' : 'Reminders Paused'}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Asks “Did you make any transaction today?” at your chosen time
                      </div>
                    </div>
                  </div>
                  <input
                    type="time"
                    aria-label="Daily reminder time"
                    value={`${String(reminderSettings.hour).padStart(2, '0')}:${String(reminderSettings.minute).padStart(2, '0')}`}
                    onChange={(e) => {
                      const [hStr, mStr] = e.target.value.split(':');
                      const hour = Number(hStr);
                      const minute = Number(mStr);
                      if (Number.isFinite(hour) && Number.isFinite(minute)) {
                        const next = saveDailyReminderSettings({ hour, minute });
                        setReminderSettings(next);
                      }
                    }}
                    className="h-8 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-mono-num text-[var(--text)]"
                  />
                </div>

                {reminderTestMsg && (
                  <div className="p-2.5 rounded-xl bg-[var(--primary-soft)] text-xs font-medium text-[var(--primary)]">
                    {reminderTestMsg}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Appears on your mobile status bar &amp; notification shade at your chosen time.
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      const msg = await triggerTestReminderNotification();
                      setReminderTestMsg(msg);
                    }}
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    Test Reminder
                  </Button>
                </div>
              </div>
            </FinancialCard>
          </div>
        )}

        {/* Tab 2: Cashbooks */}
        {settingsTab === 'books' && (
          <div className="space-y-4 sm:space-y-5 animate-fade-slide">
            {/* Multi-Books Manager */}
            <FinancialCard
              title="Cashbooks (Multi-Books)"
              subtitle="Separate cashbooks for personal, business, travel, or family"
              action={
                <Button size="sm" onClick={() => openBookModal()}>
                  <Plus className="w-3.5 h-3.5" />
                  New Book
                </Button>
              }
            >
              <div className="space-y-2">
                {bookSummaries.map(({ book, cashIn, cashOut, balance, count }) => {
                  const isActive = activeBookId === book.id;
                  return (
                    <div
                      key={book.id}
                      className={`p-3 rounded-xl border text-xs transition-colors space-y-2 ${isActive
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)]/70'
                        : 'border-[var(--border)] bg-[var(--surface-elevated)]/60 hover:bg-[var(--surface-elevated)]'
                        }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveBookId(book.id)}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                          <span className="font-semibold text-sm text-[var(--text)] truncate">{book.name}</span>
                          {isActive && (
                            <span className="shrink-0 px-2 py-0.5 rounded-full bg-[var(--primary)] text-white text-[10px] font-semibold">
                              Active
                            </span>
                          )}
                        </button>
                        <span
                          className={`shrink-0 font-mono-num font-bold text-xs sm:text-sm ${balance >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
                            }`}
                        >
                          {formatMoney(balance, currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border)]/50">
                        <div className="text-[11px] text-[var(--text-secondary)] truncate">
                          {count} entries · In {formatMoney(cashIn, currency)} · Out {formatMoney(cashOut, currency)}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openBookModal(book)}
                            aria-label={`Rename ${book.name}`}
                            className="p-1.5 rounded-lg hover:bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {cashBooks.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(`Delete "${book.name}" and its ${count} entries?`)) {
                                  void deleteBook(book.id);
                                }
                              }}
                              aria-label={`Delete ${book.name}`}
                              className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--text-muted)] hover:text-[var(--danger)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </FinancialCard>

            <CustomCategoriesCard />
          </div>
        )}

        {/* Tab 3: Wallets, Accounts & Auto-Sync */}
        {settingsTab === 'wallets' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 animate-fade-slide">
            {/* Wallets Management */}
            <FinancialCard
              title="Wallets & Accounts"
              subtitle="Track Cash, Bank, EVC Plus, JEEB, eDahab, and mobile money balances"
              action={
                <Button size="sm" onClick={() => openWalletModal()}>
                  <Plus className="w-3.5 h-3.5" />
                  Add Wallet
                </Button>
              }
            >
              <div className="space-y-2">
                {summary.walletBalances.map(({ account, balance }) => (
                  <div
                    key={account.id}
                    className="p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                        <Wallet className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[var(--text)] truncate">{account.name}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {walletTypeLabel(account)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-bold font-mono-num text-sm mr-1">{formatMoney(balance, currency)}</span>
                      <button
                        type="button"
                        title="Edit Wallet"
                        onClick={() => openWalletModal(account)}
                        className="p-1.5 rounded-lg hover:bg-[var(--primary-soft)] text-[var(--text-muted)] hover:text-[var(--primary)]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {summary.walletBalances.length > 1 && (
                        <button
                          type="button"
                          title="Delete Wallet"
                          onClick={async () => {
                            await db.accounts.delete(account.id);
                            await refresh();
                          }}
                          className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--text-muted)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </FinancialCard>

            <WalletSyncSettingsCard />
          </div>
        )}

        {/* Tab 3: Appearance, Language & Currency */}
        {settingsTab === 'appearance' && (
          <div className="space-y-4 sm:space-y-5 animate-fade-slide">
            <FinancialCard
              title="Color Theme & Preferences"
              subtitle="Personalize your colors, language, and default currency"
            >
              <div className="space-y-5">
                <div className="space-y-4">
                  {/* Light Themes */}
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                      Light Themes ({THEME_OPTIONS.filter((o) => !o.isDark).length})
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                      {THEME_OPTIONS.filter((o) => !o.isDark).map((opt) => {
                        const active = mode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setMode(opt.id)}
                            className={`group rounded-xl border p-2 text-left transition-all ${active
                              ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20 bg-[var(--primary-soft)]/50 shadow-xs'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)]/40 hover:border-[var(--border-strong)]'
                              }`}
                          >
                            {/* Mini live theme preview */}
                            <div
                              className="h-10 rounded-lg border border-black/10 p-1.5 flex flex-col justify-between mb-2"
                              style={{ backgroundColor: opt.bg }}
                            >
                              <div className="flex items-center justify-between">
                                <span
                                  className="w-7 h-1.5 rounded-full"
                                  style={{ backgroundColor: opt.swatch }}
                                />
                                <span
                                  className="w-2.5 h-2.5 rounded-full"
                                  style={{ backgroundColor: opt.swatch }}
                                />
                              </div>
                              <div
                                className="h-3.5 rounded-md border border-black/5"
                                style={{ backgroundColor: opt.surface }}
                              />
                            </div>
                            <div className="flex items-center justify-between gap-1 px-0.5">
                              <span className="text-xs font-semibold text-[var(--text)] truncate">
                                {opt.label}
                              </span>
                              {active && <Check className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dark Themes */}
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                      Dark &amp; OLED Themes ({THEME_OPTIONS.filter((o) => o.isDark).length})
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                      {THEME_OPTIONS.filter((o) => o.isDark).map((opt) => {
                        const active = mode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setMode(opt.id)}
                            className={`group rounded-xl border p-2 text-left transition-all ${active
                              ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20 bg-[var(--primary-soft)]/50 shadow-xs'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)]/40 hover:border-[var(--border-strong)]'
                              }`}
                          >
                            {/* Mini live dark preview */}
                            <div
                              className="h-10 rounded-lg border border-white/10 p-1.5 flex flex-col justify-between mb-2"
                              style={{ backgroundColor: opt.bg }}
                            >
                              <div className="flex items-center justify-between">
                                <span
                                  className="w-7 h-1.5 rounded-full"
                                  style={{ backgroundColor: opt.swatch }}
                                />
                                <span
                                  className="w-2.5 h-2.5 rounded-full"
                                  style={{ backgroundColor: opt.swatch }}
                                />
                              </div>
                              <div
                                className="h-3.5 rounded-md border border-white/10"
                                style={{ backgroundColor: opt.surface }}
                              />
                            </div>
                            <div className="flex items-center justify-between gap-1 px-0.5">
                              <span className="text-xs font-semibold text-[var(--text)] truncate">
                                {opt.label}
                              </span>
                              {active && <Check className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* App Font & Numbers Picker (5 fonts) */}
                <div className="pt-3 border-t border-[var(--border)]">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                    App Font &amp; Numbers ({FONT_OPTIONS.length} fonts)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                    {FONT_OPTIONS.map((opt) => {
                      const active = font === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setFont(opt.id)}
                          className={`rounded-xl border p-2.5 text-left transition-all ${active
                            ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20 bg-[var(--primary-soft)]/50 shadow-xs'
                            : 'border-[var(--border)] bg-[var(--surface-elevated)]/40 hover:border-[var(--border-strong)]'
                            }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className="text-xs font-bold text-[var(--text)] truncate"
                              style={{ fontFamily: opt.display }}
                            >
                              {opt.label}
                            </span>
                            {active && <Check className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />}
                          </div>
                          <div
                            className="text-sm font-bold text-[var(--primary)] mt-1 tabular-nums"
                            style={{ fontFamily: opt.num }}
                          >
                            $1,250.00
                          </div>
                          <div
                            className="text-[10px] text-[var(--text-muted)] mt-0.5 truncate"
                            style={{ fontFamily: opt.sans }}
                          >
                            {opt.tagline}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[var(--border)]">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                      Language
                    </label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                      className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold"
                    >
                      <option value="en">English (LTR)</option>
                      <option value="so">Somali (LTR)</option>
                      <option value="ar">Arabic (RTL)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                      Default Currency
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => void updatePreferences({ currency: e.target.value as CurrencyCode })}
                      className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="SOS">SOS (Sh)</option>
                      <option value="KES">KES (KSh)</option>
                      <option value="ETB">ETB (Br)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                      <option value="AED">AED</option>
                      <option value="SAR">SAR</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[var(--text)]">Welcome Tour &amp; App Guide</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Preview the animated welcome screen and feature walkthrough anytime.
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => window.dispatchEvent(new Event('hisaably:open-welcome'))}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" />
                    View Welcome Tour
                  </Button>
                </div>
              </div>
            </FinancialCard>
          </div>
        )}

        {/* Tab 4: App Install & Backup */}
        {settingsTab === 'data' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 animate-fade-slide">
            {/* Install App (PWA) */}
            <FinancialCard
              title="Install App (PWA)"
              subtitle="Use Hisaably offline on your phone or desktop home screen"
            >
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/70 text-xs">
                  <span className="flex items-center gap-2.5 font-semibold text-[var(--text)]">
                    <span className="w-8 h-8 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                      <Smartphone className="w-4 h-4" />
                    </span>
                    <span>{isInstalled ? 'Installed as App' : 'Running in Browser'}</span>
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${isInstalled
                      ? 'bg-emerald-500/15 text-[var(--success)]'
                      : 'bg-[var(--surface)] text-[var(--text-muted)] border border-[var(--border)]'
                      }`}
                  >
                    {isInstalled ? 'Offline Ready' : 'PWA Ready'}
                  </span>
                </div>

                {canInstall ? (
                  <Button size="sm" onClick={() => void promptInstall()} className="w-full">
                    <Download className="w-3.5 h-3.5" />
                    Install Hisaably App
                  </Button>
                ) : isIos ? (
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    On iPhone/iPad: tap the <strong>Share</strong> icon in Safari, then choose{' '}
                    <strong>Add to Home Screen</strong>.
                  </p>
                ) : isInstalled ? (
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Hisaably is installed and works offline with local storage and automatic cloud sync.
                  </p>
                ) : (
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Open your browser menu and select <strong>Install App</strong> or{' '}
                    <strong>Add to Home Screen</strong> to use Hisaably like a native app.
                  </p>
                )}
              </div>
            </FinancialCard>

            {/* Backup & Data */}
            <FinancialCard
              title="Backup & Data Management"
              subtitle="Export, restore, or reset your local cashbook data"
            >
              <div className="space-y-3.5">
                <div className="p-3.5 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--border)] flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Export all personal cashbook entries, budgets, goals, and IOUs to JSON, restore from a backup file, or clear sample data.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setBackupOpen(true)} className="w-full">
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--primary)]" />
                    Backup &amp; Reset
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setRecycleBinItems(listRecycleBin());
                      setRecycleBinOpen(true);
                    }}
                    className="w-full"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-[var(--primary)]" />
                    Recycle Bin ({recycleBinItems.length})
                  </Button>
                  <label className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-[6px] border border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--primary)] text-xs font-semibold text-[var(--text)] cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5 text-[var(--primary)]" />
                    <span>Import CSV</span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleImportCSV(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
            </FinancialCard>

            {/* Privacy Policy */}
            <FinancialCard
              title="Privacy Policy"
              subtitle="How Hisaably protects your financial data"
            >
              <div className="space-y-3.5">
                <div className="p-3.5 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--border)] flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-[var(--success)] flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Your data stays local-first on your device, syncs privately under your own Google account when signed in, and is never sold or shared with advertisers.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setPrivacyPolicyOpen(true)}
                  className="w-full"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--primary)]" />
                  Read Full Privacy Policy
                </Button>
              </div>
            </FinancialCard>

            {/* About Developer */}
            <FinancialCard
              title="About Developer"
              subtitle="Built with care for fast personal & business cashbook tracking"
            >
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-[var(--surface-elevated)]/70 border border-[var(--border)] flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[var(--primary)] text-white flex items-center justify-center font-display font-bold text-sm shrink-0 shadow-xs">
                    IA
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-[var(--text)] truncate">
                      Ibrahim Ahmed Hassan
                    </div>
                    <div className="text-[11px] font-medium text-[var(--primary)]">
                      Creator &amp; Lead Developer · Hisaably
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Version 1.0 · Web, PWA &amp; Android (10–17)
                    </div>
                  </div>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Designed to make daily Cash In, Cash Out, Multi-Books, Budgets, Goals, and AI insights effortless offline and across devices.
                </p>
              </div>
            </FinancialCard>
          </div>
        )}
        {modals}
      </div>
    );
  }

  // Personal Home Dashboard
  const activeBookTitle = activeBook ? activeBook.name : 'All Cashbooks';
  const dayOfMonth = Math.max(1, new Date().getDate());
  const dailyAvgSpend = Math.round(summary.monthExpense / dayOfMonth);
  const hasMonthActivity = summary.monthIncome > 0 || summary.monthExpense > 0;
  const insightTone = !hasMonthActivity
    ? 'neutral'
    : summary.savingsRate >= 20
      ? 'good'
      : summary.monthExpense > summary.monthIncome
        ? 'warn'
        : 'neutral';
  const insightText = !hasMonthActivity
    ? 'Ready to track! Add a Cash In or Cash Out entry to see live monthly insights.'
    : summary.savingsRate >= 20
      ? `Great momentum — saving ${summary.savingsRate}% this month (avg ${formatMoney(dailyAvgSpend, currency)}/day).`
      : summary.monthExpense > summary.monthIncome
        ? `Outflow exceeds inflow this month (avg ${formatMoney(dailyAvgSpend, currency)}/day) — review your budgets.`
        : `Positive cashflow (${summary.savingsRate}% saved) · Avg spend ${formatMoney(dailyAvgSpend, currency)}/day.`;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Unified Desktop Welcome & Quick Action Panel */}
      <div className="hidden sm:block rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Welcome · {formatDisplayDate(today)}
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--text)] truncate">
                {activeBookTitle}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button size="sm" variant="secondary" onClick={() => navigate('/ai')}>
              <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" />
              Ask AI
            </Button>
            <Button size="sm" onClick={() => openTxModal('income')}>
              <Plus className="w-3.5 h-3.5" />
              Cash In (+)
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openTxModal('expense')}
            >
              <Plus className="w-3.5 h-3.5 text-[var(--danger)]" />
              Cash Out (−)
            </Button>
            <Button size="sm" variant="secondary" onClick={() => openTxModal('transfer')}>
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Transfer
            </Button>
          </div>
        </div>

        {/* Theme-Aware Bento KPI Cards (Tablet & Desktop) */}
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3.5 pt-2">
          <button
            type="button"
            onClick={() => navigate('/analytics')}
            className="text-start rounded-2xl border border-[var(--primary)]/30 p-4 shadow-xs hover:shadow-md transition-all group"
            style={{
              background:
                'linear-gradient(145deg, color-mix(in srgb, var(--primary) 16%, var(--surface)), var(--surface))',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Personal Net Worth</span>
              <span className="w-8 h-8 rounded-xl bg-[var(--primary)] text-white flex items-center justify-center shadow-xs">
                <Wallet className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-bold font-mono-num tracking-tight text-[var(--text)] mt-2.5 truncate">
              {formatMoney(summary.netWorth, currency)}
            </div>
            <div className="text-[11px] font-medium text-[var(--primary)] mt-1">
              {summary.savingsRate}% savings rate · Cash {formatMoney(summary.netCash, currency)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('/transactions')}
            className="text-start rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs hover:border-[var(--success)]/40 hover:shadow-md transition-all"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Month Cash In (+)</span>
              <span className="w-8 h-8 rounded-xl bg-emerald-500/12 text-[var(--success)] flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-bold font-mono-num tracking-tight text-[var(--success)] mt-2.5 truncate">
              +{formatMoney(summary.monthIncome, currency)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-1 truncate">
              {summary.incomeDeltaPct !== null
                ? `${summary.incomeDeltaPct >= 0 ? '↑' : '↓'} ${Math.abs(summary.incomeDeltaPct)}% vs last mo`
                : 'Collected this month'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('/transactions')}
            className="text-start rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs hover:border-[var(--danger)]/40 hover:shadow-md transition-all"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Month Cash Out (−)</span>
              <span className="w-8 h-8 rounded-xl bg-red-500/12 text-[var(--danger)] flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-bold font-mono-num tracking-tight text-[var(--danger)] mt-2.5 truncate">
              -{formatMoney(summary.monthExpense, currency)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-1 truncate">
              {summary.expenseDeltaPct !== null
                ? `${summary.expenseDeltaPct >= 0 ? '↑' : '↓'} ${Math.abs(summary.expenseDeltaPct)}% vs last mo`
                : 'Spent this month'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('/goals')}
            className="text-start rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs hover:border-[var(--primary)]/40 hover:shadow-md transition-all"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Goals &amp; IOUs</span>
              <span className="w-8 h-8 rounded-xl bg-amber-500/12 text-[var(--warning)] flex items-center justify-center">
                <Target className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-bold font-mono-num tracking-tight text-[var(--text)] mt-2.5 truncate">
              {formatMoney(summary.totalGoalsSaved, currency)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-1">
              Net IOUs: {formatMoney(summary.totalLent - summary.totalBorrowed, currency)}
            </div>
          </button>
        </div>

        {/* Integrated Smart Monthly Insight Row */}
        <div className="pt-3 border-t border-[var(--border)]/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${insightTone === 'good'
                ? 'bg-emerald-500/12 text-[var(--success)]'
                : insightTone === 'warn'
                  ? 'bg-red-500/12 text-[var(--danger)]'
                  : 'bg-[var(--primary-soft)] text-[var(--primary)]'
                }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <p className="text-xs font-medium text-[var(--text-secondary)] truncate">
              <span className="font-semibold text-[var(--text)] me-1.5">Monthly Insight:</span>
              {insightText}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/analytics')}
            className="text-xs font-semibold text-[var(--primary)] hover:underline shrink-0"
          >
            View Reports →
          </button>
        </div>
      </div>

      {/* Mobile Dashboard Redesign (< sm) */}
      <div className="sm:hidden space-y-3.5">
        {/* Elevated Hero Balance Card */}
        <div
          className="relative overflow-hidden rounded-3xl border border-[var(--border)] p-4 shadow-sm"
          style={{
            background:
              'radial-gradient(circle at top right, color-mix(in srgb, var(--primary) 22%, transparent), transparent 60%), linear-gradient(155deg, color-mix(in srgb, var(--primary) 12%, var(--surface)), var(--surface) 68%)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--surface)]/85 backdrop-blur-xs border border-[var(--border)] text-[11px] font-semibold text-[var(--primary)] truncate">
              <BookOpen className="w-3 h-3 shrink-0" />
              <span className="truncate">{activeBookTitle}</span>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/ai')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--primary)]/12 border border-[var(--primary)]/25 text-[10px] font-bold text-[var(--primary)] active:scale-95 transition-transform"
              >
                <Sparkles className="w-3 h-3" />
                Ask AI
              </button>
              <span className="px-2.5 py-1 rounded-full bg-[var(--surface)]/85 border border-[var(--border)] text-[10px] font-bold text-[var(--text-secondary)] tabular-nums">
                {summary.savingsRate}% saved
              </span>
            </div>
          </div>

          <div className="mt-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Net Cash Balance
            </div>
            <div
              className={`text-[32px] leading-tight font-bold font-mono-num tracking-tight mt-0.5 ${summary.netCash >= 0 ? 'text-[var(--text)]' : 'text-[var(--danger)]'
                }`}
            >
              {formatMoney(summary.netCash, currency)}
            </div>
          </div>

          {/* Month In vs Out Ratio Bar */}
          {(() => {
            const totalFlow = summary.monthIncome + summary.monthExpense;
            const inPct = totalFlow > 0 ? Math.round((summary.monthIncome / totalFlow) * 100) : 50;
            const outPct = totalFlow > 0 ? 100 - inPct : 50;
            return (
              <div className="mt-3.5 space-y-1">
                <div className="h-2 w-full rounded-full bg-[var(--border)]/70 overflow-hidden flex">
                  <div
                    className="h-full bg-[var(--success)] transition-all duration-300"
                    style={{ width: `${totalFlow > 0 ? inPct : 0}%` }}
                  />
                  <div
                    className="h-full bg-[var(--danger)] transition-all duration-300"
                    style={{ width: `${totalFlow > 0 ? outPct : 0}%` }}
                  />
                </div>
                {totalFlow > 0 && (
                  <div className="flex items-center justify-between text-[10px] font-semibold text-[var(--text-muted)] tabular-nums">
                    <span className="text-[var(--success)]">{inPct}% Inflow</span>
                    <span className="text-[var(--danger)]">{outPct}% Outflow</span>
                  </div>
                )}
              </div>
            );
          })()}

          <div className="grid grid-cols-2 gap-2.5 mt-3">
            <button
              type="button"
              onClick={() => navigate('/transactions')}
              className="text-start p-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-xs active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <span className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--success)]" />
                  Month In
                </span>
                {summary.incomeDeltaPct !== null && (
                  <span className="text-[9px] font-bold text-[var(--success)]">
                    {summary.incomeDeltaPct >= 0 ? '↑' : '↓'}{Math.abs(summary.incomeDeltaPct)}%
                  </span>
                )}
              </div>
              <div className="text-sm font-bold font-mono-num text-[var(--success)] mt-0.5 truncate">
                +{formatMoney(summary.monthIncome, currency)}
              </div>
            </button>
            <button
              type="button"
              onClick={() => navigate('/transactions')}
              className="text-start p-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-xs active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <span className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--danger)]" />
                  Month Out
                </span>
                {summary.expenseDeltaPct !== null && (
                  <span className="text-[9px] font-bold text-[var(--danger)]">
                    {summary.expenseDeltaPct >= 0 ? '↑' : '↓'}{Math.abs(summary.expenseDeltaPct)}%
                  </span>
                )}
              </div>
              <div className="text-sm font-bold font-mono-num text-[var(--danger)] mt-0.5 truncate">
                -{formatMoney(summary.monthExpense, currency)}
              </div>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 mt-3">
            <button
              type="button"
              onClick={() => openTxModal('income')}
              className="h-10 rounded-2xl bg-[var(--primary)] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-transform"
            >
              <Plus className="w-4 h-4" />
              Cash In (+)
            </button>
            <button
              type="button"
              onClick={() => openTxModal('expense')}
              className="h-10 rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-transform"
            >
              <Plus className="w-4 h-4 text-[var(--danger)]" />
              Cash Out (−)
            </button>
          </div>
        </div>

        {/* Mobile Quick Actions Grid */}
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => openTxModal('transfer')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[11px] font-semibold text-[var(--text-secondary)] active:scale-95 transition-transform shadow-xs"
          >
            <span className="w-9 h-9 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
              <ArrowLeftRight className="w-4 h-4" />
            </span>
            <span>Transfer</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/transactions')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[11px] font-semibold text-[var(--text-secondary)] active:scale-95 transition-transform shadow-xs"
          >
            <span className="w-9 h-9 rounded-xl bg-emerald-500/12 text-[var(--success)] flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </span>
            <span>Ledger</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/budgets')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[11px] font-semibold text-[var(--text-secondary)] active:scale-95 transition-transform shadow-xs"
          >
            <span className="w-9 h-9 rounded-xl bg-amber-500/12 text-[var(--warning)] flex items-center justify-center">
              <PiggyBank className="w-4 h-4" />
            </span>
            <span>Budgets</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/analytics')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[11px] font-semibold text-[var(--text-secondary)] active:scale-95 transition-transform shadow-xs"
          >
            <span className="w-9 h-9 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
            <span>Reports</span>
          </button>
        </div>

        {/* Mobile Horizontal Wallets Snap Carousel */}
        {summary.walletBalances.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Wallets
              </span>
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="text-[11px] font-semibold text-[var(--primary)]"
              >
                Manage →
              </button>
            </div>
            <div className="flex items-stretch gap-2.5 overflow-x-auto snap-x snap-mandatory pb-1">
              {summary.walletBalances.map(({ account, balance }) => (
                <button
                  key={account.id}
                  type="button"
                  onClick={() => {
                    setWalletFilter(account.id);
                    navigate('/transactions');
                  }}
                  className="snap-start shrink-0 min-w-[136px] text-start p-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xs active:scale-[0.98] transition-transform"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="w-6 h-6 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                      <Wallet className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase truncate">
                      {account.type || 'Wallet'}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-secondary)] truncate mt-2">
                    {account.name}
                  </div>
                  <div className={`text-sm font-bold font-mono-num mt-0.5 truncate ${balance >= 0 ? 'text-[var(--text)]' : 'text-[var(--danger)]'}`}>
                    {formatMoney(balance, currency)}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Mobile Compact Goals & Net IOUs Strip */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/goals')}
            className="text-start p-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xs flex items-center justify-between gap-2 active:scale-[0.98] transition-transform"
          >
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Goals Saved
              </div>
              <div className="text-base font-bold font-mono-num text-[var(--primary)] mt-0.5 truncate">
                {formatMoney(summary.totalGoalsSaved, currency)}
              </div>
            </div>
            <span className="w-8 h-8 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" />
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/goals')}
            className="text-start p-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xs flex items-center justify-between gap-2 active:scale-[0.98] transition-transform"
          >
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Net IOUs
              </div>
              <div className="text-base font-bold font-mono-num text-[var(--text)] mt-0.5 truncate">
                {formatMoney(summary.totalLent - summary.totalBorrowed, currency, { showSign: true })}
              </div>
            </div>
            <span className="w-8 h-8 rounded-xl bg-amber-500/12 text-[var(--warning)] flex items-center justify-center shrink-0">
              <HandHeart className="w-4 h-4" />
            </span>
          </button>
        </div>

        {/* Mobile Smart Monthly Insight Card */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 flex items-start justify-between gap-2.5 shadow-xs animate-fade-slide">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${insightTone === 'good'
                ? 'bg-emerald-500/12 text-[var(--success)]'
                : insightTone === 'warn'
                  ? 'bg-red-500/12 text-[var(--danger)]'
                  : 'bg-[var(--primary-soft)] text-[var(--primary)]'
                }`}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Smart Monthly Insight
              </div>
              <p className="text-xs font-medium text-[var(--text)] leading-relaxed line-clamp-2 mt-0.5">
                {insightText}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/analytics')}
            className="text-xs font-semibold text-[var(--primary)] shrink-0 mt-0.5"
          >
            Reports →
          </button>
        </div>

        {/* Mobile Segmented Chart Switcher */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex p-0.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]">
              <button
                type="button"
                onClick={() => setMobileHomeChart('trend')}
                className={`px-3 py-1 rounded-[9px] text-xs font-semibold transition-colors ${mobileHomeChart === 'trend'
                  ? 'bg-[var(--primary)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)]'
                  }`}
              >
                7-Day Flow
              </button>
              <button
                type="button"
                onClick={() => setMobileHomeChart('donut')}
                className={`px-3 py-1 rounded-[9px] text-xs font-semibold transition-colors ${mobileHomeChart === 'donut'
                  ? 'bg-[var(--primary)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)]'
                  }`}
              >
                Top Spend
              </button>
            </div>
            <button
              type="button"
              onClick={() => navigate('/analytics')}
              className="text-xs font-semibold text-[var(--primary)]"
            >
              Analytics →
            </button>
          </div>
          {mobileHomeChart === 'trend' ? (
            <TrendChart
              data={summary.chartData}
              currency={currency}
              primaryLabel="Income"
              secondaryLabel="Expense"
            />
          ) : (
            <DonutChart
              segments={summary.spendSegments}
              currency={currency}
              centerLabel="Spent"
              centerValue={formatMoney(summary.monthExpense, currency, { compact: true })}
            />
          )}
        </div>
      </div>

      {/* Due Recurring Entries 1-Tap Action Card */}
      {dueRecurring.length > 0 && (
        <div className="rounded-2xl border border-[var(--primary)]/30 bg-[var(--surface)] p-3.5 sm:p-4 shadow-xs space-y-2.5 animate-fade-slide">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                <RefreshCw className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--text)]">
                  Recurring Due ({dueRecurring.length})
                </div>
                <div className="text-[11px] text-[var(--text-muted)] truncate">
                  Log scheduled weekly or monthly entries for today
                </div>
              </div>
            </div>
            <Button size="sm" onClick={() => void postDueRecurring(dueRecurring)}>
              <Check className="w-3.5 h-3.5" />
              Post All
            </Button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {dueRecurring.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void postDueRecurring([item])}
                className="shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/80 hover:border-[var(--primary)] text-xs transition-colors"
              >
                <span className="font-semibold text-[var(--text)] truncate max-w-[140px]">{item.title}</span>
                <span className={`font-bold font-mono-num ${item.kind === 'income' ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
                  {item.kind === 'income' ? '+' : '-'}{formatMoney(item.amount, currency)}
                </span>
                <span className="text-[10px] font-bold text-[var(--primary)] uppercase">Log</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Desktop Chart + Category Breakdown */}
      <div className="hidden sm:grid grid-cols-1 xl:grid-cols-12 gap-5">
        <FinancialCard
          title="7-Day Income vs Expenses"
          subtitle="Daily personal cash flow"
          className="xl:col-span-7"
        >
          <TrendChart
            data={summary.chartData}
            currency={currency}
            primaryLabel="Income"
            secondaryLabel="Expense"
          />
        </FinancialCard>

        <FinancialCard
          title="Top Spending Categories (This Month)"
          action={
            <Button variant="ghost" size="sm" onClick={() => navigate('/analytics')}>
              Analytics
            </Button>
          }
          className="xl:col-span-5"
        >
          <DonutChart
            segments={summary.spendSegments}
            currency={currency}
            centerLabel="Spent"
            centerValue={formatMoney(summary.monthExpense, currency, { compact: true })}
          />
        </FinancialCard>
      </div>

      <FinancialCard
        title="Recent Transactions"
        action={
          <Button variant="ghost" size="sm" onClick={() => navigate('/transactions')}>
            <Wallet className="w-3.5 h-3.5" />
            All ({scopedTransactions.length})
          </Button>
        }
      >
        {scopedTransactions.length === 0 ? (
          <div className="py-6 text-center space-y-2.5">
            <p className="text-xs text-[var(--text-muted)]">
              No transactions in this book yet. Record your first Cash In (+) or Cash Out (−).
            </p>
            <div className="flex items-center justify-center gap-2">
              <Button size="sm" onClick={() => openTxModal('income')}>
                <Plus className="w-3.5 h-3.5" />
                Cash In (+)
              </Button>
              <Button size="sm" variant="secondary" onClick={() => openTxModal('expense')}>
                <Plus className="w-3.5 h-3.5 text-[var(--danger)]" />
                Cash Out (−)
              </Button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {scopedTransactions.slice(0, 8).map((tx) => (
              <button
                key={tx.id}
                type="button"
                onClick={() => openEditTx(tx)}
                className="w-full py-2.5 flex items-center justify-between gap-2 text-sm text-start hover:bg-[var(--surface-elevated)]/50 rounded-[4px] px-1 -mx-1 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${tx.kind === 'income'
                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : tx.kind === 'expense'
                        ? 'bg-red-500/12 text-red-700 dark:text-red-300'
                        : 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                      }`}
                  >
                    {tx.kind === 'transfer' ? (
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    ) : (
                      <CategoryIcon category={tx.category} className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-medium truncate">{tx.title}</div>
                    <div className="text-xs text-[var(--text-muted)] truncate">
                      {formatDisplayDate(tx.date)} • {tx.category} • {tx.accountName}
                    </div>
                  </div>
                </div>
                <span
                  className={`font-bold tabular-nums shrink-0 ${tx.kind === 'income'
                    ? 'text-[var(--success)]'
                    : tx.kind === 'expense'
                      ? 'text-[var(--danger)]'
                      : 'text-[var(--text)]'
                    }`}
                >
                  {tx.kind === 'income' ? '+' : tx.kind === 'expense' ? '-' : ''}
                  {formatMoney(tx.amount, currency)}
                </span>
              </button>
            ))}
          </div>
        )}
      </FinancialCard>

      {/* Mobile Bottom-Right Floating Action Button (+) for Income & Expense */}
      {fabOpen && (
        <div
          className="sm:hidden fixed inset-0 z-20 bg-black/20 no-print"
          onClick={() => setFabOpen(false)}
        />
      )}
      <div className="sm:hidden fixed right-4 bottom-[calc(82px+env(safe-area-inset-bottom))] z-30 flex flex-col items-end gap-2 no-print">
        {fabOpen && (
          <div className="flex flex-col items-end gap-2 animate-fade-slide">
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                openTxModal('income');
              }}
              className="inline-flex items-center gap-2 h-10 px-3.5 rounded-full bg-[var(--success)] text-white text-xs font-semibold shadow-md"
            >
              <Plus className="w-4 h-4" />
              Cash In (Income)
            </button>
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                openTxModal('expense');
              }}
              className="inline-flex items-center gap-2 h-10 px-3.5 rounded-full bg-[var(--danger)] text-white text-xs font-semibold shadow-md"
            >
              <Plus className="w-4 h-4" />
              Cash Out (Expense)
            </button>
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                openTxModal('transfer');
              }}
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] text-xs font-semibold shadow-md"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--primary)]" />
              Transfer
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => setFabOpen((v) => !v)}
          aria-label={fabOpen ? 'Close quick add menu' : 'Add income or expense'}
          className="w-13 h-13 rounded-full bg-[var(--primary)] text-white shadow-lg flex items-center justify-center transition-transform active:scale-95"
        >
          <Plus className={`w-6 h-6 transition-transform duration-200 ${fabOpen ? 'rotate-45' : ''}`} />
        </button>
      </div>
      {modals}
    </div>
  );
}
