import React, { useMemo, useState } from 'react';
import {
  Check,
  Loader2,
  Plus,
  Send,
  Settings2,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import { toISODate } from '../../lib/formatting/date';
import { formatMoney, toMinorUnits } from '../../lib/formatting/money';
import {
  AI_MODELS,
  askFinancialAssistant,
  getAiConfig,
  parseNaturalTransaction,
  saveAiConfig,
  type AiChatMessage,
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

export function AiAssistantDrawer({ open, onClose }: AiAssistantDrawerProps) {
  const { activeBusiness } = useAuth();
  const {
    accounts,
    personalTransactions,
    personalBudgets,
    personalGoals,
    personalDebts,
    cashBooks,
    activeBookId,
    refresh,
  } = useWorkspace();

  const [tab, setTab] = useState<'chat' | 'quickadd'>('chat');
  const [configOpen, setConfigOpen] = useState(false);
  const [cfgBase, setCfgBase] = useState(() => getAiConfig().baseUrl);
  const [cfgKey, setCfgKey] = useState(() => getAiConfig().apiKey);
  const [cfgModel, setCfgModel] = useState(() => getAiConfig().model);
  const [cfgSaved, setCfgSaved] = useState(false);

  // Chat state
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Quick Add state
  const [quickInput, setQuickInput] = useState('');
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ParsedTransactionDraft | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const currency = activeBusiness?.currency || 'USD';
  const today = toISODate(new Date());
  const thisMonth = today.slice(0, 7);

  const financialSnapshot = useMemo(() => {
    const bookTxs =
      activeBookId === 'all'
        ? personalTransactions
        : personalTransactions.filter((t) => (t.bookId || DEFAULT_BOOK_ID) === activeBookId);
    const activeBookName =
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

    const catTotals = new Map<string, number>();
    for (const tx of monthTxs) {
      if (tx.kind === 'expense') {
        catTotals.set(tx.category, (catTotals.get(tx.category) || 0) + tx.amount);
      }
    }
    const topCats = [...catTotals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([c, amt]) => `${c}: ${formatMoney(amt, currency)}`)
      .join(', ');

    const budgetsSummary = personalBudgets
      .map((b) => {
        const spent = catTotals.get(b.category) || 0;
        const pct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
        return `${b.category}: ${formatMoney(spent, currency)} / ${formatMoney(b.monthlyLimit, currency)} (${pct}%)`;
      })
      .join('; ');

    const goalsSummary = personalGoals
      .map((g) => `${g.name}: ${formatMoney(g.savedAmount, currency)} / ${formatMoney(g.targetAmount, currency)}`)
      .join('; ');

    const openDebts = personalDebts.filter((d) => d.status !== 'settled');
    const lent = openDebts.filter((d) => d.direction === 'lent').reduce((s, d) => s + d.amount, 0);
    const borrowed = openDebts.filter((d) => d.direction === 'borrowed').reduce((s, d) => s + d.amount, 0);

    return [
      `Active Cashbook: ${activeBookName} | Currency: ${currency} | Month: ${thisMonth}`,
      `Net Cash Balance: ${formatMoney(netCash, currency)} (${bookTxs.length} total entries)`,
      `This Month Cash In: ${formatMoney(monthIn, currency)} | Cash Out: ${formatMoney(monthOut, currency)} | Net: ${formatMoney(monthIn - monthOut, currency, { showSign: true })} | Savings Rate: ${savingsRate}%`,
      `Wallets: ${accounts.map((a) => a.name).join(', ') || 'None'}`,
      `Top Expense Categories This Month: ${topCats || 'None yet'}`,
      `Monthly Budgets: ${budgetsSummary || 'None set'}`,
      `Savings Goals: ${goalsSummary || 'None set'}`,
      `Open IOUs: Lent ${formatMoney(lent, currency)}, Borrowed ${formatMoney(borrowed, currency)}`,
    ].join('\n');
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
  ]);

  if (!open) return null;

  const sendQuestion = async (promptText?: string) => {
    const q = (promptText ?? chatInput).trim();
    if (!q || chatLoading) return;
    setChatError(null);
    setChatInput('');
    const nextHistory: AiChatMessage[] = [...messages, { role: 'user', content: q }];
    setMessages(nextHistory);
    setChatLoading(true);
    try {
      const reply = await askFinancialAssistant(q, financialSnapshot, messages);
      setMessages([...nextHistory, { role: 'assistant', content: reply }]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'AI request failed.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleParseQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickInput.trim();
    if (!text || quickLoading) return;
    setQuickError(null);
    setSavedNotice(null);
    setDraft(null);
    setQuickLoading(true);
    try {
      const parsed = await parseNaturalTransaction(text, {
        currency,
        wallets: accounts.map((a) => a.name),
        incomeCategories: PERSONAL_INCOME_CATEGORIES,
        expenseCategories: PERSONAL_EXPENSE_CATEGORIES,
        today,
      });
      setDraft(parsed);
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : 'Could not understand that entry.');
    } finally {
      setQuickLoading(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!draft) return;
    const matchedAcc =
      accounts.find((a) => a.name.toLowerCase() === (draft.accountName || '').toLowerCase()) ||
      accounts[0];
    const amountMinor = toMinorUnits(draft.amount, currency);
    if (amountMinor <= 0) return;

    await db.personalTransactions.add({
      id: uid('ptx'),
      bookId: activeBookId === 'all' ? DEFAULT_BOOK_ID : activeBookId,
      kind: draft.kind,
      title: draft.title,
      category: draft.category,
      amount: amountMinor,
      accountId: matchedAcc?.id || 'acc_cash',
      accountName: matchedAcc?.name || draft.accountName || 'Cash',
      date: draft.date || today,
      recurring: 'none',
      notes: draft.notes,
      createdAt: new Date().toISOString(),
    });
    await refresh();
    setSavedNotice(`Saved "${draft.title}" (${formatMoney(amountMinor, currency)})`);
    setDraft(null);
    setQuickInput('');
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    saveAiConfig({ baseUrl: cfgBase, apiKey: cfgKey, model: cfgModel });
    setCfgSaved(true);
    window.setTimeout(() => setCfgSaved(false), 2000);
    setConfigOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4 no-print">
      <div className="w-full sm:max-w-lg max-h-[88dvh] sm:max-h-[82dvh] rounded-t-3xl sm:rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl flex flex-col overflow-hidden animate-sheet-up">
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
                Smart insights &amp; natural-language entry
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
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

        {/* Optional AI Config Panel */}
        {configOpen && (
          <form
            onSubmit={handleSaveConfig}
            className="p-3.5 border-b border-[var(--border)] bg-[var(--surface-elevated)]/70 space-y-2.5 animate-fade-slide"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                  API Base URL
                </label>
                <input
                  type="url"
                  value={cfgBase}
                  onChange={(e) => setCfgBase(e.target.value)}
                  placeholder="https://api.laalaa.me"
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
                placeholder="sk-..."
                className="w-full h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-mono-num"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--primary)] text-white text-xs font-semibold"
              >
                <Check className="w-3.5 h-3.5" />
                Save AI Config
              </button>
            </div>
          </form>
        )}

        {cfgSaved && (
          <div className="px-4 py-1.5 bg-[var(--primary-soft)] text-[var(--primary)] text-xs font-semibold text-center">
            AI settings saved
          </div>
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
                    Ask me anything about your cashbook in <strong>English, Somali, or Arabic</strong> — spending breakdown, saving tips, budgets, or IOUs.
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
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-[var(--primary)] text-white rounded-br-md'
                          : 'bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text)] rounded-bl-md'
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                ))
              )}

              {chatLoading && (
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] py-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--primary)]" />
                  <span>Thinking...</span>
                </div>
              )}

              {chatError && (
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-[var(--danger)]">
                  {chatError}
                </div>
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
                placeholder="Ask about your cashflow, budgets, savings..."
                className="flex-1 h-10 px-3.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-xs focus:outline-none focus:border-[var(--primary)]"
              />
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
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Type or paste a sentence in English, Somali, or Arabic and AI will extract the amount, category, and wallet automatically.
            </p>

            <form onSubmit={handleParseQuickAdd} className="space-y-2.5">
              <textarea
                rows={3}
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder='e.g. "Spent 18.50 on lunch with EVC Plus" or "Received 450 salary into Bank"'
                className="w-full p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs focus:outline-none focus:border-[var(--primary)] resize-none"
              />
              <button
                type="submit"
                disabled={quickLoading || !quickInput.trim()}
                className="w-full h-10 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {quickLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Parsing with AI...
                  </>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4" />
                    Parse Transaction
                  </>
                )}
              </button>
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

            {draft && (
              <div className="p-3.5 rounded-2xl border border-[var(--primary)]/35 bg-[var(--surface-elevated)]/70 space-y-3 animate-fade-slide">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      draft.kind === 'income'
                        ? 'bg-emerald-500/15 text-[var(--success)]'
                        : draft.kind === 'expense'
                          ? 'bg-red-500/15 text-[var(--danger)]'
                          : 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                    }`}
                  >
                    {draft.kind === 'income' ? 'Cash In (+)' : draft.kind === 'expense' ? 'Cash Out (−)' : 'Transfer'}
                  </span>
                  <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                    {draft.source === 'ai' ? 'Parsed by AI' : 'Instant Local Parse'}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-[var(--text)] truncate">{draft.title}</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {draft.category} · {draft.accountName || accounts[0]?.name || 'Cash'} · {draft.date}
                    </div>
                  </div>
                  <div
                    className={`text-lg font-bold font-mono-num shrink-0 ${
                      draft.kind === 'income' ? 'text-[var(--success)]' : 'text-[var(--danger)]'
                    }`}
                  >
                    {draft.kind === 'income' ? '+' : '-'}
                    {formatMoney(toMinorUnits(draft.amount, currency), currency)}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSaveDraft()}
                  className="w-full h-9 rounded-xl bg-[var(--success)] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Confirm &amp; Save to Cashbook
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
