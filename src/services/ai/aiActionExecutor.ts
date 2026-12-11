import type { Account, CashBook, CurrencyCode, ThemeMode } from '../../types/domain';
import { db } from '../database/db';
import { uid } from '../database/engine';
import { DEFAULT_BOOK_ID } from '../database/seedPersonal';
import { toMinorUnits } from '../../lib/formatting/money';
import type { AiProposedAction } from './aiService';

export async function executeAiAction(
  action: AiProposedAction,
  deps: {
    currency: CurrencyCode;
    today: string;
    thisMonth: string;
    activeBookId: string;
    accounts: Account[];
    cashBooks: CashBook[];
    refresh: () => Promise<void>;
    navigate: (path: string) => void;
    setMode: (mode: ThemeMode) => void;
    setActiveBookId: (id: string) => void;
    onAfterNavigate?: () => void;
  }
): Promise<string> {
  const p = action.payload;

  switch (action.type) {
    case 'add_transaction': {
      const amountNum = Number(p.amount);
      const amountMinor = toMinorUnits(amountNum, deps.currency);
      if (amountMinor <= 0) throw new Error('Invalid transaction amount.');
      const kind =
        p.kind === 'income' || p.kind === 'expense' || p.kind === 'transfer'
          ? p.kind
          : 'expense';
      const walletName = typeof p.accountName === 'string' ? p.accountName : '';
      const matchedAcc =
        deps.accounts.find((a) => a.name.toLowerCase() === walletName.toLowerCase()) ||
        deps.accounts[0];
      const title = String(p.title || p.category || 'Entry').trim().slice(0, 80);
      const category = String(p.category || (kind === 'income' ? 'Other Income' : 'Other')).trim();
      const date =
        typeof p.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : deps.today;

      await db.personalTransactions.add({
        id: uid('ptx'),
        bookId: deps.activeBookId === 'all' ? DEFAULT_BOOK_ID : deps.activeBookId,
        kind,
        title,
        category,
        amount: amountMinor,
        accountId: matchedAcc?.id || 'acc_cash',
        accountName: matchedAcc?.name || walletName || 'Cash',
        date,
        recurring: 'none',
        createdAt: new Date().toISOString(),
      });
      await deps.refresh();
      return `Saved "${title}" to Cashbook`;
    }

    case 'set_budget': {
      const category = String(p.category || 'Other').trim();
      const amountMinor = toMinorUnits(Number(p.amount), deps.currency);
      if (amountMinor <= 0) throw new Error('Invalid budget limit.');
      const existing = await db.personalBudgets.where('category').equals(category).first();
      await db.personalBudgets.put({
        id: existing?.id || uid('pbd'),
        category,
        monthlyLimit: amountMinor,
        month: deps.thisMonth,
      });
      await deps.refresh();
      return `Budget set for ${category}`;
    }

    case 'create_goal': {
      const name = String(p.name || 'Savings Goal').trim();
      const targetMinor = toMinorUnits(Number(p.targetAmount), deps.currency);
      const savedMinor = toMinorUnits(Number(p.savedAmount || 0), deps.currency);
      if (targetMinor <= 0) throw new Error('Invalid goal target.');
      await db.personalGoals.add({
        id: uid('pgl'),
        name,
        targetAmount: targetMinor,
        savedAmount: Math.max(0, savedMinor),
        createdAt: new Date().toISOString(),
      });
      await deps.refresh();
      return `Created goal "${name}"`;
    }

    case 'add_iou': {
      const direction = p.direction === 'borrowed' ? 'borrowed' : 'lent';
      const personName = String(p.personName || 'Contact').trim();
      const amountMinor = toMinorUnits(Number(p.amount), deps.currency);
      if (amountMinor <= 0) throw new Error('Invalid IOU amount.');
      await db.personalDebts.add({
        id: uid('pdb'),
        personName,
        direction,
        amount: amountMinor,
        paidAmount: 0,
        status: 'open',
        createdAt: new Date().toISOString(),
      });
      await deps.refresh();
      return `Recorded ${direction === 'lent' ? 'Lent to' : 'Borrowed from'} ${personName}`;
    }

    case 'navigate': {
      const path = typeof p.path === 'string' && p.path.startsWith('/') ? p.path : '/';
      deps.navigate(path);
      deps.onAfterNavigate?.();
      return `Opened ${path}`;
    }

    case 'switch_theme': {
      const theme = String(p.theme || 'cream') as ThemeMode;
      deps.setMode(theme);
      return `Switched theme to ${theme}`;
    }

    case 'switch_book': {
      const bookId = String(p.bookId || '');
      const matched =
        deps.cashBooks.find((b) => b.id === bookId) ||
        deps.cashBooks.find((b) => b.name.toLowerCase() === bookId.toLowerCase());
      if (matched) {
        deps.setActiveBookId(matched.id);
        return `Switched to ${matched.name}`;
      }
      return 'Cashbook not found';
    }

    case 'create_wallet': {
      const name = String(p.name || '').trim();
      if (!name) throw new Error('Wallet name is required.');
      const wType =
        p.type === 'cash' ||
        p.type === 'bank' ||
        p.type === 'evc_plus' ||
        p.type === 'mobile_money'
          ? p.type
          : 'mobile_money';
      const biz = await db.businesses.toCollection().first();
      await db.accounts.add({
        id: uid('acc'),
        businessId: biz?.id || 'biz_personal_1',
        name,
        type: wType,
        openingBalance: 0,
        isDefault: false,
        createdAt: new Date().toISOString(),
      });
      await deps.refresh();
      return `Added wallet "${name}"`;
    }

    case 'toggle_privacy': {
      const hide =
        typeof p.hide === 'boolean'
          ? p.hide
          : !document.documentElement.classList.contains('privacy-mode');
      document.documentElement.classList.toggle('privacy-mode', hide);
      try {
        localStorage.setItem('hisaably_privacy_mode', hide ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return hide ? 'Privacy Mode enabled (balances hidden)' : 'Privacy Mode disabled';
    }
  }
}
