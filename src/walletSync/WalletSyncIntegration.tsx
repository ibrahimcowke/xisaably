import { useCallback, useState } from 'react';
import { BellRing } from 'lucide-react';
import { useAuth } from '../app/providers/AuthProvider';
import { useWorkspace } from '../app/providers/WorkspaceDataProvider';
import { toISODate } from '../lib/formatting/date';
import { formatMoney, toMinorUnits } from '../lib/formatting/money';
import { db } from '../services/database/db';
import { uid } from '../services/database/engine';
import { DEFAULT_BOOK_ID } from '../services/database/seedPersonal';
import type { PersonalTransaction } from '../types/domain';
import { upsertCounterpartyRule } from './counterpartyMapper';
import { parseWalletAlert } from './parser';
import { QuickTagSheet } from './QuickTagSheet';
import type { RawWalletAlert, UntaggedAlertItem } from './types';
import { useWalletListener } from './useWalletListener';
import { useWalletQueue } from './useWalletQueue';

export function WalletSyncIntegration() {
  const { activeBusiness } = useAuth();
  const { accounts, activeBookId, refresh } = useWorkspace();
  const currency = activeBusiness?.currency || 'USD';

  const { queue, isDuplicate, enqueueAlert, dismissAlert } = useWalletQueue();
  const [sheetMinimized, setSheetMinimized] = useState(false);
  const [autoToast, setAutoToast] = useState<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setAutoToast(msg);
    setTimeout(() => {
      setAutoToast((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  const handleIncomingAlert = useCallback(
    async (rawAlert: RawWalletAlert) => {
      const parsed = parseWalletAlert(
        rawAlert.text,
        rawAlert.packageName,
        rawAlert.title,
        rawAlert.timestamp
      );

      // WalletNotificationListener already strictly filters to the 4 SMS providers
      // (Salaam Bank, EVC Plus / 192, e-Dahab, JEEB / 898). Never silently drop a
      // queued alert on tap if amount or direction wasn't parsed — open QuickTagSheet
      // so the user always sees the SMS and can confirm/edit before saving.
      if (!rawAlert.text.trim() && !rawAlert.title.trim()) {
        return;
      }

      if (isDuplicate(parsed)) {
        return;
      }

      // Always show the transaction in QuickTagSheet before saving so the user
      // can review/edit direction, amount, wallet, and category before it hits the ledger.
      const added = enqueueAlert(parsed);
      if (added) {
        setSheetMinimized(false);
      }
    },
    [enqueueAlert, isDuplicate]
  );

  useWalletListener((alert) => {
    void handleIncomingAlert(alert);
  });

  const activeItem: UntaggedAlertItem | undefined = queue[0];

  const handleSaveSheet = async (data: {
    item: UntaggedAlertItem;
    kind: 'income' | 'expense';
    amount: number;
    title: string;
    category: string;
    accountId: string;
    notes: string;
    autoTagFuture: boolean;
  }) => {
    const acc = accounts.find((a) => a.id === data.accountId) || accounts[0];
    if (!acc) return;

    const amountMinor = toMinorUnits(data.amount, currency);
    if (amountMinor <= 0) return;

    const { parsed } = data.item;
    const record: PersonalTransaction = {
      id: uid('ptx'),
      bookId: activeBookId === 'all' ? DEFAULT_BOOK_ID : activeBookId,
      kind: data.kind,
      title: data.title,
      category: data.category,
      amount: amountMinor,
      accountId: acc.id,
      accountName: acc.name,
      date: toISODate(new Date(parsed.timestamp || Date.now())),
      recurring: 'none',
      notes: data.notes || undefined,
      createdAt: new Date().toISOString(),
    };

    await db.personalTransactions.add(record);

    if (data.autoTagFuture) {
      const ruleKey = parsed.counterpartyPhone || parsed.counterpartyName || data.title;
      if (ruleKey) {
        upsertCounterpartyRule({
          key: ruleKey,
          displayName: data.title,
          category: data.category,
          kind: data.kind,
        });
      }
    }

    dismissAlert(data.item.id);
    await refresh();
    showNotice(
      `Saved ${data.kind === 'income' ? '+' : '-'}${formatMoney(amountMinor, currency)} (${data.title})`
    );
  };

  return (
    <>
      {autoToast && (
        <div className="fixed top-16 right-4 z-50 px-3.5 py-2 rounded-xl border border-[var(--primary)]/30 bg-[var(--surface)] text-xs font-semibold text-[var(--text)] shadow-lg animate-fade-slide no-print">
          {autoToast}
        </div>
      )}

      {activeItem && !sheetMinimized && (
        <QuickTagSheet
          item={activeItem}
          totalQueued={queue.length}
          accounts={accounts}
          defaultCurrency={currency}
          onSave={handleSaveSheet}
          onSkip={(id) => dismissAlert(id)}
          onLater={() => setSheetMinimized(true)}
        />
      )}

      {queue.length > 0 && sheetMinimized && (
        <button
          type="button"
          onClick={() => setSheetMinimized(false)}
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-[var(--primary)] text-white text-xs font-bold shadow-xl hover:opacity-95 transition-transform active:scale-95 no-print"
        >
          <BellRing className="w-4 h-4" />
          Tag {queue.length} wallet {queue.length === 1 ? 'alert' : 'alerts'}
        </button>
      )}
    </>
  );
}
