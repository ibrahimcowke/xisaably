import { useCallback, useState } from 'react';
import { BellRing } from 'lucide-react';
import { useAuth } from '../app/providers/AuthProvider';
import { useWorkspace } from '../app/providers/WorkspaceDataProvider';
import { toISODate } from '../lib/formatting/date';
import { isMobileWalletType } from '../lib/accounting/walletTypes';
import { formatMoney, toMinorUnits } from '../lib/formatting/money';
import { db } from '../services/database/db';
import { uid } from '../services/database/engine';
import { DEFAULT_BOOK_ID } from '../services/database/seedPersonal';
import type { PersonalTransaction } from '../types/domain';
import { resolveCounterparty, upsertCounterpartyRule } from './counterpartyMapper';
import { parseWalletAlert } from './parser';
import { QuickTagSheet } from './QuickTagSheet';
import type { RawWalletAlert, UntaggedAlertItem, WalletProvider } from './types';
import { useWalletListener } from './useWalletListener';
import { useWalletQueue } from './useWalletQueue';

function pickAccountForProvider(
  provider: WalletProvider,
  accounts: ReturnType<typeof useWorkspace>['accounts']
) {
  if (provider === 'SALAAM_BANK') {
    const salaam = accounts.find((a) => a.name.toLowerCase().includes('salaam'));
    if (salaam) return salaam;
    const bank = accounts.find((a) => a.type === 'bank');
    if (bank) return bank;
  }
  const providerType = provider === 'EVC_PLUS' ? 'evc_plus' : provider === 'JEEB' ? 'jeeb' : provider === 'EDAHAB' ? 'edahab' : '';
  if (providerType) {
    const byType = accounts.find((a) => a.type === providerType);
    if (byType) return byType;
  }
  const needle =
    provider === 'EVC_PLUS'
      ? 'evc'
      : provider === 'JEEB'
        ? 'jeeb'
        : provider === 'EDAHAB'
          ? 'edahab'
          : '';
  if (needle) {
    const exact = accounts.find((a) => a.name.toLowerCase().includes(needle));
    if (exact) return exact;
  }
  return (
    accounts.find((a) => isMobileWalletType(a.type)) || accounts[0]
  );
}

export function WalletSyncIntegration() {
  const { activeBusiness } = useAuth();
  const { accounts, activeBookId, refresh } = useWorkspace();
  const currency = activeBusiness?.currency || 'USD';

  const { queue, isDuplicate, markSeen, enqueueAlert, dismissAlert } = useWalletQueue();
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

      // Strictly accept only the 4 allowed SMS providers
      if (parsed.provider === 'UNKNOWN' || parsed.direction === 'UNKNOWN' || !parsed.amount) {
        return;
      }

      if (isDuplicate(parsed)) {
        return;
      }

      const counterpartyKey = parsed.counterpartyPhone || parsed.counterpartyName;
      const rule = counterpartyKey ? resolveCounterparty(counterpartyKey) : null;

      if (
        rule &&
        parsed.confidence === 'high' &&
        parsed.amount !== null &&
        parsed.amount > 0 &&
        accounts.length > 0
      ) {
        const acc = pickAccountForProvider(parsed.provider, accounts);
        if (acc) {
          const kind: 'income' | 'expense' =
            parsed.direction === 'IN' ? 'income' : 'expense';
          const amountMinor = toMinorUnits(parsed.amount, currency);
          if (amountMinor > 0) {
            markSeen(parsed);
            const record: PersonalTransaction = {
              id: uid('ptx'),
              bookId: activeBookId === 'all' ? DEFAULT_BOOK_ID : activeBookId,
              kind,
              title: rule.displayName,
              category: rule.category,
              amount: amountMinor,
              accountId: acc.id,
              accountName: acc.name,
              date: toISODate(new Date(parsed.timestamp || Date.now())),
              recurring: 'none',
              notes: parsed.referenceId
                ? `Auto-synced (${parsed.provider}) · Ref: ${parsed.referenceId}`
                : `Auto-synced (${parsed.provider})`,
              createdAt: new Date().toISOString(),
            };
            await db.personalTransactions.add(record);
            await refresh();
            showNotice(
              `Auto-logged ${kind === 'income' ? '+' : '-'}${formatMoney(amountMinor, currency)} · ${rule.displayName}`
            );
            return;
          }
        }
      }

      const added = enqueueAlert(parsed);
      if (added) {
        setSheetMinimized(false);
      }
    },
    [accounts, activeBookId, currency, enqueueAlert, isDuplicate, markSeen, refresh, showNotice]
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
