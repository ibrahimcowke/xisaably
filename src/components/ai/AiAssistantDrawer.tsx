import React, { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Loader2,
  Mic,
  Plus,
  RotateCcw,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  Wand2,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useTheme } from '../../app/providers/ThemeProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import { toISODate } from '../../lib/formatting/date';
import { formatMoney, toMinorUnits } from '../../lib/formatting/money';
import { executeAiAction } from '../../services/ai/aiActionExecutor';
import {
  isVoiceSupported,
  readImageAsBase64,
  startVoiceCapture,
} from '../../services/ai/aiMediaHelpers';
import {
  AI_MODELS,
  askFinancialAssistant,
  getAiConfig,
  parseNaturalTransactions,
  resetAiConfig,
  saveAiConfig,
  scanReceiptImage,
  testAiConnection,
  type AiChatMessage,
  type AiProposedAction,
  type FinancialAiContext,
  type ParsedTransactionDraft,
} from '../../services/ai/aiService';
import { db } from '../../services/database/db';
import { uid } from '../../services/database/engine';
import {
  DEFAULT_BOOK_ID,
  PERSONAL_EXPENSE_CATEGORIES,
  PERSONAL_INCOME_CATEGORIES,
} from '../../services/database/seedPersonal';

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
}

const QUICK_PROMPTS = [
  'Analyze my spending this month',
  'Where can I save 20% next month?',
  'Am I close to any budget limit?',
  'Summarize my wallets & IOUs',
];

const QUICK_ADD_EXAMPLES = [
  'Spent 18.50 on lunch with EVC Plus',
  'Received 450 salary into Bank',
  '12 coffee cash\n35 groceries evc',
];

export function AiAssistantDrawer({ open, onClose }: AiAssistantDrawerProps) {
  const navigate = useNavigate();
  const { setMode } = useTheme();
  const { activeBusiness } = useAuth();
  const {
    accounts,
    personalTransactions,
    personalBudgets,
    personalGoals,
    personalDebts,
    cashBooks,
    activeBookId,
    setActiveBookId,
    refresh,
  } = useWorkspace();

  const [tab, setTab] = useState<'chat' | 'quickadd'>('chat');
  const [configOpen, setConfigOpen] = useState(false);
  const [cfgBase, setCfgBase] = useState(() => getAiConfig().baseUrl);
  const [cfgKey, setCfgKey] = useState(() => getAiConfig().apiKey);
  const [cfgModel, setCfgModel] = useState(() => getAiConfig().model);
  const [cfgStatus, setCfgStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [testingConn, setTestingConn] = useState(false);

  // Chat state
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatNote, setChatNote] = useState<string | null>(null);

  // Quick Add state (supports 1 or multiple drafts with inline edit!)
  const [quickInput, setQuickInput] = useState('');
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<ParsedTransactionDraft[]>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [listeningChat, setListeningChat] = useState(false);
  const [listeningQuick, setListeningQuick] = useState(false);

  const currency = activeBusiness?.currency || 'USD';
  const today = toISODate(new Date());
  const thisMonth = today.slice(0, 7);

  const financialCtx = useMemo<FinancialAiContext>(() => {
    const bookTxs =
      activeBookId === 'all'
        ? personalTransactions
        : personalTransactions.filter((t) => (t.bookId || DEFAULT_BOOK_ID) === activeBookId);
    const bookName =
      activeBookId === 'all'
        ? 'All Cashbooks'
        : cashBooks.find((b) => b.id === activeBookId)?.name || 'Personal Book';

    const monthTxs = bookTxs.filter((t) => t.date.startsWith(thisMonth));
    const monthIn = monthTxs
      .filter((t) => t.kind === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const monthOut = monthTxs
      .filter((t) => t.kind === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const totalIn = bookTxs.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amount, 0);
    const totalOut = bookTxs.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0);
    const netCash = totalIn - totalOut;
    const savingsRate = monthIn > 0 ? Math.round(((monthIn - monthOut) / monthIn) * 100) : 0;
    const dayOfMonth = Math.max(1, new Date().getDate());
    const dailyAvg = Math.round(monthOut / dayOfMonth);

    const catTotals = new Map<string, number>();
    let largestExpTx: (typeof monthTxs)[number] | undefined;
    for (const tx of monthTxs) {
      if (tx.kind === 'expense') {
        catTotals.set(tx.category, (catTotals.get(tx.category) || 0) + tx.amount);
        if (!largestExpTx || tx.amount > largestExpTx.amount) largestExpTx = tx;
      }
    }

    const topCategories = [...catTotals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([category, amount]) => ({
        category,
        amount,
        amountText: formatMoney(amount, currency),
        pct: monthOut > 0 ? Math.round((amount / monthOut) * 100) : 0,
      }));

    // Wallet balances
    const wallets = accounts.map((acc) => {
      let bal = acc.openingBalance || 0;
      for (const tx of bookTxs) {
        if (tx.kind === 'income' && tx.accountId === acc.id) bal += tx.amount;
        else if (tx.kind === 'expense' && tx.accountId === acc.id) bal -= tx.amount;
        else if (tx.kind === 'transfer') {
          if (tx.accountId === acc.id) bal -= tx.amount;
          if (tx.toAccountId === acc.id) bal += tx.amount;
        }
      }
      return { name: acc.name, balanceText: formatMoney(bal, currency) };
    });

    const budgets = personalBudgets.map((b) => {
      const spent = catTotals.get(b.category) || 0;
      const pct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
      return {
        category: b.category,
        spentText: formatMoney(spent, currency),
        limitText: formatMoney(b.monthlyLimit, currency),
        pct,
      };
    });

    const goals = personalGoals.map((g) => ({
      name: g.name,
      savedText: formatMoney(g.savedAmount, currency),
      targetText: formatMoney(g.targetAmount, currency),
      pct: g.targetAmount > 0 ? Math.round((g.savedAmount / g.targetAmount) * 100) : 0,
    }));

    const openDebts = personalDebts.filter((d) => d.status !== 'settled');
    const lent = openDebts.filter((d) => d.direction === 'lent').reduce((s, d) => s + d.amount, 0);
    const borrowed = openDebts.filter((d) => d.direction === 'borrowed').reduce((s, d) => s + d.amount, 0);

    const netCashText = formatMoney(netCash, currency);
    const monthInText = formatMoney(monthIn, currency);
    const monthOutText = formatMoney(monthOut, currency);
    const monthNetText = formatMoney(monthIn - monthOut, currency, { showSign: true });
    const dailyAvgSpendText = formatMoney(dailyAvg, currency);
    const lentText = formatMoney(lent, currency);
    const borrowedText = formatMoney(borrowed, currency);

    const snapshotText = [
      `Active Cashbook: ${bookName} | Currency: ${currency} | Month: ${thisMonth}`,
      `Net Cash Balance: ${netCashText} (${bookTxs.length} total entries)`,
      `This Month Cash In: ${monthInText} | Cash Out: ${monthOutText} | Net: ${monthNetText} | Savings Rate: ${savingsRate}% | Daily Avg Spend: ${dailyAvgSpendText}`,
      `Wallets: ${wallets.map((w) => `${w.name} (${w.balanceText})`).join(', ') || 'None'}`,
      `Top Expense Categories: ${topCategories.map((c) => `${c.category} ${c.amountText} (${c.pct}%)`).join(', ') || 'None'}`,
      `Monthly Budgets: ${budgets.map((b) => `${b.category} ${b.spentText}/${b.limitText} (${b.pct}%)`).join('; ') || 'None'}`,
      `Savings Goals: ${goals.map((g) => `${g.name} ${g.savedText}/${g.targetText} (${g.pct}%)`).join('; ') || 'None'}`,
      `Open IOUs: Lent ${lentText}, Borrowed ${borrowedText}`,
    ].join('\n');

    return {
      bookName,
      currency,
      month: thisMonth,
      netCashText,
      monthIn,
      monthOut,
      monthInText,
      monthOutText,
      monthNetText,
      savingsRate,
      dailyAvgSpendText,
      entryCount: bookTxs.length,
      topCategories,
      largestExpense: largestExpTx
        ? {
            title: largestExpTx.title,
            category: largestExpTx.category,
            amountText: formatMoney(largestExpTx.amount, currency),
            date: largestExpTx.date,
          }
        : undefined,
      wallets,
      budgets,
      goals,
      lentText,
      borrowedText,
      recentTxLines: [...bookTxs]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, 12)
        .map(
          (t) =>
            `${t.date} | ${t.kind === 'income' ? '+' : t.kind === 'expense' ? '-' : '⇄'}${formatMoney(t.amount, currency)} | ${t.title} (${t.category}) · ${t.accountName}`
        ),
      availableBooks: cashBooks.map((b) => ({ id: b.id, name: b.name })),
      availableWallets: accounts.map((a) => a.name),
      incomeCategories: PERSONAL_INCOME_CATEGORIES,
      expenseCategories: PERSONAL_EXPENSE_CATEGORIES,
      today,
      snapshotText,
    };
  }, [
    accounts,
    activeBookId,
    cashBooks,
    currency,
    personalBudgets,
    personalDebts,
    personalGoals,
    personalTransactions,
    thisMonth,
    today,
  ]);

  if (!open) return null;

  const sendQuestion = async (promptText?: string) => {
    const q = (promptText ?? chatInput).trim();
    if (!q || chatLoading) return;
    setChatNote(null);
    setChatInput('');
    const nextHistory: AiChatMessage[] = [...messages, { role: 'user', content: q }];
    setMessages(nextHistory);
    setChatLoading(true);
    try {
      const reply = await askFinancialAssistant(q, financialCtx, messages);
      setMessages([
        ...nextHistory,
        {
          role: 'assistant',
          content: reply.content,
          source: reply.source,
          actions: reply.actions,
        },
      ]);
      if (reply.note) setChatNote(reply.note);
    } finally {
      setChatLoading(false);
    }
  };

  const handleRunAction = async (msgIndex: number, action: AiProposedAction) => {
    if (action.applied) return;
    const summaryMsg = await executeAiAction(action, {
      currency,
      today,
      thisMonth,
      activeBookId,
      accounts,
      cashBooks,
      refresh,
      navigate,
      setMode,
      setActiveBookId,
      onAfterNavigate: onClose,
    });
    setMessages((prev) =>
      prev.map((m, i) =>
        i === msgIndex
          ? {
              ...m,
              actions: m.actions?.map((a) => (a.id === action.id ? { ...a, applied: true } : a)),
            }
          : m
      )
    );
    setChatNote(summaryMsg);
  };

  const handleParseQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickInput.trim();
    if (!text || quickLoading) return;
    setQuickError(null);
    setSavedNotice(null);
    setDrafts([]);
    setQuickLoading(true);
    try {
      const parsed = await parseNaturalTransactions(text, {
        currency,
        wallets: accounts.map((a) => a.name),
        incomeCategories: PERSONAL_INCOME_CATEGORIES,
        expenseCategories: PERSONAL_EXPENSE_CATEGORIES,
        today,
      });
      setDrafts(parsed);
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : 'Could not understand that entry.');
    } finally {
      setQuickLoading(false);
    }
  };

  const handleScanReceipt = async (file: File) => {
    setQuickError(null);
    setSavedNotice(null);
    setDrafts([]);
    setQuickLoading(true);
    try {
      const { base64, mimeType } = await readImageAsBase64(file);
      const parsed = await scanReceiptImage(base64, mimeType, {
        currency,
        wallets: accounts.map((a) => a.name),
        incomeCategories: PERSONAL_INCOME_CATEGORIES,
        expenseCategories: PERSONAL_EXPENSE_CATEGORIES,
        today,
      });
      setDrafts(parsed);
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : 'Could not scan that receipt.');
    } finally {
      setQuickLoading(false);
    }
  };

  const updateDraft = (index: number, patch: Partial<ParsedTransactionDraft>) => {
    setDrafts((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  };

  const removeDraft = (index: number) => {
    setDrafts((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveAllDrafts = async () => {
    if (drafts.length === 0) return;
    const now = new Date().toISOString();
    const targetBookId = activeBookId === 'all' ? DEFAULT_BOOK_ID : activeBookId;
    const records = drafts
      .map((d) => {
        const amountMinor = toMinorUnits(d.amount, currency);
        if (amountMinor <= 0) return null;
        const matchedAcc =
          accounts.find((a) => a.name.toLowerCase() === (d.accountName || '').toLowerCase()) ||
          accounts[0];
        return {
          id: uid('ptx'),
          bookId: targetBookId,
          kind: d.kind,
          title: d.title.trim() || d.category,
          category: d.category,
          amount: amountMinor,
          accountId: matchedAcc?.id || 'acc_cash',
          accountName: matchedAcc?.name || d.accountName || 'Cash',
          date: d.date || today,
          recurring: 'none' as const,
          notes: d.notes,
          createdAt: now,
        };
      })
      .filter((r): r is NonNullable<typeof r> => Boolean(r));

    if (records.length === 0) return;
    await db.personalTransactions.bulkAdd(records);
    await refresh();
    setSavedNotice(
      records.length === 1
        ? `Saved "${records[0].title}" (${formatMoney(records[0].amount, currency)})`
        : `Saved ${records.length} entries to Cashbook`
    );
    setDrafts([]);
    setQuickInput('');
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    saveAiConfig({ baseUrl: cfgBase, apiKey: cfgKey, model: cfgModel });
    setCfgStatus({ ok: true, text: 'AI settings saved.' });
  };

  const handleTestConnection = async () => {
    saveAiConfig({ baseUrl: cfgBase, apiKey: cfgKey, model: cfgModel });
    setTestingConn(true);
    setCfgStatus(null);
    try {
      const res = await testAiConnection();
      setCfgStatus({ ok: res.ok, text: res.message });
    } finally {
      setTestingConn(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4 no-print">
      <div className="w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[84dvh] rounded-t-3xl sm:rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl flex flex-col overflow-hidden animate-sheet-up">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--primary)] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-sm text-[var(--text)] truncate">
                Hisaably AI Assistant
              </h2>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                Live insights &amp; multi-entry AI quick add
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {tab === 'chat' && messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setChatNote(null);
                }}
                aria-label="Clear chat"
                title="New chat"
                className="w-8 h-8 rounded-full flex items-center justify-center border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text)]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setConfigOpen((v) => !v)}
              aria-label="AI Settings"
              title="AI API Settings"
              className={`w-8 h-8 rounded-full flex items-center justify-center border transition-colors ${
                configOpen
                  ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                  : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              <Settings2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Assistant"
              className="w-8 h-8 rounded-full flex items-center justify-center border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* AI Config Panel */}
        {configOpen && (
          <form
            onSubmit={handleSaveConfig}
            className="p-3.5 border-b border-[var(--border)] bg-[var(--surface-elevated)]/70 space-y-2.5 animate-fade-slide"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                  Gemini API Base URL
                </label>
                <input
                  type="url"
                  value={cfgBase}
                  onChange={(e) => setCfgBase(e.target.value)}
                  placeholder="https://generativelanguage.googleapis.com"
                  className="w-full h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                  Model
                </label>
                <select
                  value={cfgModel}
                  onChange={(e) => setCfgModel(e.target.value)}
                  className="w-full h-8 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium"
                >
                  {AI_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                API Key
              </label>
              <input
                type="password"
                value={cfgKey}
                onChange={(e) => setCfgKey(e.target.value)}
                placeholder="AQ.Ab... or AIza..."
                className="w-full h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-mono-num"
              />
            </div>

            {cfgStatus && (
              <div
                className={`p-2 rounded-lg text-[11px] font-medium ${
                  cfgStatus.ok
                    ? 'bg-emerald-500/12 text-[var(--success)]'
                    : 'bg-amber-500/12 text-[var(--warning)]'
                }`}
              >
                {cfgStatus.text}
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={testingConn}
                  onClick={() => void handleTestConnection()}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold text-[var(--text)] disabled:opacity-50"
                >
                  {testingConn ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Wifi className="w-3.5 h-3.5 text-[var(--primary)]" />
                  )}
                  Test API
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const fresh = resetAiConfig();
                    setCfgBase(fresh.baseUrl);
                    setCfgKey(fresh.apiKey);
                    setCfgModel(fresh.model);
                    setCfgStatus({ ok: true, text: 'Reset to default Gemini settings.' });
                  }}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text)]"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--primary)] text-white text-xs font-semibold"
              >
                <Check className="w-3.5 h-3.5" />
                Save Config
              </button>
            </div>
          </form>
        )}

        {/* Mode Switcher Tabs */}
        <div className="px-4 pt-3 pb-2">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/70">
            <button
              type="button"
              onClick={() => setTab('chat')}
              className={`h-8 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                tab === 'chat'
                  ? 'bg-[var(--primary)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Ask Finance AI
            </button>
            <button
              type="button"
              onClick={() => setTab('quickadd')}
              className={`h-8 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                tab === 'quickadd'
                  ? 'bg-[var(--primary)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              AI Quick Entry
            </button>
          </div>
        </div>

        {/* Body */}
        {tab === 'chat' ? (
          <>
            <div className="flex-1 overflow-y-auto px-4 py-2 space-y-3 min-h-[240px]">
              {messages.length === 0 ? (
                <div className="space-y-3 py-2">
                  <div className="p-3.5 rounded-2xl bg-[var(--surface-elevated)]/70 border border-[var(--border)] text-xs text-[var(--text-secondary)] leading-relaxed">
                    Ask anything about <strong>{financialCtx.bookName}</strong> in{' '}
                    <strong>English, Somali, or Arabic</strong> — works with Cloud AI and automatic instant offline intelligence.
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {QUICK_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendQuestion(prompt)}
                        className="text-left p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)] text-xs font-medium text-[var(--text)] transition-colors"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-[var(--primary)] text-white rounded-br-md'
                          : 'bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text)] rounded-bl-md'
                      }`}
                    >
                      {m.content}
                    </div>
                    {m.role === 'assistant' && m.actions && m.actions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1.5 max-w-[88%]">
                        {m.actions.map((act) => (
                          <button
                            key={act.id}
                            type="button"
                            disabled={act.applied}
                            onClick={() => void handleRunAction(idx, act)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-all ${
                              act.applied
                                ? 'bg-emerald-500/12 border-emerald-500/30 text-[var(--success)]'
                                : 'bg-[var(--primary-soft)] border-[var(--primary)]/35 text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white shadow-xs'
                            }`}
                          >
                            {act.applied ? (
                              <Check className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Zap className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{act.applied ? `Applied: ${act.label}` : act.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {m.role === 'assistant' && m.source && (
                      <span className="text-[10px] text-[var(--text-muted)] mt-1 px-1">
                        {m.source === 'cloud' ? 'Cloud AI' : 'Smart Local AI'}
                      </span>
                    )}
                  </div>
                ))
              )}

              {chatLoading && (
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] py-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--primary)]" />
                  <span>Analyzing your cashbook...</span>
                </div>
              )}

              {chatNote && (
                <div className="text-[10px] text-[var(--text-muted)] px-1">{chatNote}</div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendQuestion();
              }}
              className="p-3 border-t border-[var(--border)] flex items-center gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask about your cashflow, budgets, or tell AI what to do..."
                className="flex-1 h-10 px-3.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-xs focus:outline-none focus:border-[var(--primary)]"
              />
              {isVoiceSupported() && (
                <button
                  type="button"
                  onClick={() => {
                    if (listeningChat) return;
                    setListeningChat(true);
                    startVoiceCapture({
                      onTranscript: (t) => setChatInput((prev) => (prev ? `${prev} ${t}` : t)),
                      onError: (msg) => setChatNote(msg),
                      onEnd: () => setListeningChat(false),
                    });
                  }}
                  aria-label="Voice input"
                  title="Speak to AI"
                  className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    listeningChat
                      ? 'border-[var(--danger)] bg-red-500/15 text-[var(--danger)] animate-pulse'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                  }`}
                >
                  <Mic className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                aria-label="Send message"
                className="w-10 h-10 rounded-full bg-[var(--primary)] text-white flex items-center justify-center shrink-0 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Type, speak, or scan a receipt photo in English, Somali, or Arabic. Edit any detail before saving.
            </p>

            {/* Example chips */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_ADD_EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setQuickInput(ex)}
                  className="px-2.5 py-1 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)]/70 hover:border-[var(--primary)] text-[11px] font-medium text-[var(--text-secondary)]"
                >
                  {ex.replace('\n', ' + ')}
                </button>
              ))}
            </div>

            <form onSubmit={handleParseQuickAdd} className="space-y-2.5">
              <textarea
                rows={3}
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder='e.g. "Spent 18.50 on lunch with EVC Plus" (one per line for multiple entries)'
                className="w-full p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs focus:outline-none focus:border-[var(--primary)] resize-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={quickLoading || !quickInput.trim()}
                  className="flex-1 h-10 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {quickLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      Parse Entries
                    </>
                  )}
                </button>
                <label
                  title="Scan Receipt or Bill Photo"
                  className="h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--primary)] text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Camera className="w-4 h-4 text-[var(--primary)]" />
                  <span>Scan</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleScanReceipt(f);
                      e.target.value = '';
                    }}
                  />
                </label>
                {isVoiceSupported() && (
                  <button
                    type="button"
                    onClick={() => {
                      if (listeningQuick) return;
                      setListeningQuick(true);
                      startVoiceCapture({
                        onTranscript: (t) => setQuickInput((prev) => (prev ? `${prev}\n${t}` : t)),
                        onError: (msg) => setQuickError(msg),
                        onEnd: () => setListeningQuick(false),
                      });
                    }}
                    aria-label="Voice Quick Entry"
                    title="Speak entry"
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                      listeningQuick
                        ? 'border-[var(--danger)] bg-red-500/15 text-[var(--danger)] animate-pulse'
                        : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                    }`}
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                )}
              </div>
            </form>

            {quickError && (
              <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-[var(--danger)]">
                {quickError}
              </div>
            )}

            {savedNotice && (
              <div className="p-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-xs font-semibold text-[var(--success)] flex items-center gap-1.5">
                <Check className="w-4 h-4 shrink-0" />
                {savedNotice}
              </div>
            )}

            {drafts.length > 0 && (
              <div className="space-y-2.5 animate-fade-slide">
                {drafts.map((d, idx) => {
                  const catPool =
                    d.kind === 'income' ? PERSONAL_INCOME_CATEGORIES : PERSONAL_EXPENSE_CATEGORIES;
                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-2xl border border-[var(--primary)]/35 bg-[var(--surface-elevated)]/70 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <select
                            value={d.kind}
                            onChange={(e) =>
                              updateDraft(idx, {
                                kind: e.target.value as ParsedTransactionDraft['kind'],
                              })
                            }
                            className="h-7 px-2 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[11px] font-bold"
                          >
                            <option value="expense">Cash Out (−)</option>
                            <option value="income">Cash In (+)</option>
                            <option value="transfer">Transfer</option>
                          </select>
                          <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                            {d.source === 'ai' ? 'Cloud AI' : 'Smart Local'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeDraft(idx)}
                          aria-label="Remove parsed entry"
                          className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={d.title}
                          onChange={(e) => updateDraft(idx, { title: e.target.value })}
                          placeholder="Title"
                          className="col-span-2 h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold"
                        />
                        <input
                          type="number"
                          step="any"
                          value={d.amount}
                          onChange={(e) => updateDraft(idx, { amount: Number(e.target.value) })}
                          className="h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-bold font-mono-num text-right"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          aria-label="Category"
                          value={d.category}
                          onChange={(e) => updateDraft(idx, { category: e.target.value })}
                          className="h-8 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[11px] font-medium"
                        >
                          {!catPool.includes(d.category) && <option value={d.category}>{d.category}</option>}
                          {catPool.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Wallet"
                          value={d.accountName || accounts[0]?.name || 'Cash'}
                          onChange={(e) => updateDraft(idx, { accountName: e.target.value })}
                          className="h-8 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[11px] font-medium"
                        >
                          {accounts.map((a) => (
                            <option key={a.id} value={a.name}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="date"
                          aria-label="Date"
                          value={d.date || today}
                          onChange={(e) => updateDraft(idx, { date: e.target.value })}
                          className="h-8 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[11px] font-medium font-mono-num"
                        />
                      </div>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => void handleSaveAllDrafts()}
                  className="w-full h-10 rounded-xl bg-[var(--success)] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  Confirm &amp; Save {drafts.length === 1 ? 'Entry' : `${drafts.length} Entries`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
