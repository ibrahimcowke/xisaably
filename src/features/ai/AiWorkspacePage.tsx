import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Zap,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useTheme } from '../../app/providers/ThemeProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import { PageHeader } from '../../components/ui/Primitives';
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
  buildFinancialAiContext,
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
  getAllExpenseCategories,
  getAllIncomeCategories,
} from '../../services/database/customCategories';
import { DEFAULT_BOOK_ID } from '../../services/database/seedPersonal';

const QUICK_PROMPTS = [
  'Generate my Income & Expense report',
  'Break down my income sources this month',
  'Analyze my top expenses & where to cut',
  'Compare my monthly income vs expense trend',
];

const QUICK_ADD_EXAMPLES = [
  'Spent 18.50 on lunch with EVC Plus',
  'Received 450 salary into Bank',
  '12 coffee cash\n35 groceries evc',
];

export function AiWorkspacePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const autoPromptSentRef = useRef(false);
  const [mobileAiTab, setMobileAiTab] = useState<'chat' | 'quick'>('chat');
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

  // Quick Add state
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

  const incomeCategories = useMemo(() => getAllIncomeCategories(), []);
  const expenseCategories = useMemo(() => getAllExpenseCategories(), []);

  const financialCtx = useMemo<FinancialAiContext>(
    () =>
      buildFinancialAiContext({
        accounts,
        personalTransactions,
        personalBudgets,
        personalGoals,
        personalDebts,
        cashBooks,
        activeBookId,
        currency,
        thisMonth,
        today,
        incomeCategories,
        expenseCategories,
      }),
    [
      accounts,
      activeBookId,
      cashBooks,
      currency,
      expenseCategories,
      incomeCategories,
      personalBudgets,
      personalDebts,
      personalGoals,
      personalTransactions,
      thisMonth,
      today,
    ]
  );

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

  useEffect(() => {
    const statePrompt = (location.state as { autoPrompt?: string } | null)?.autoPrompt;
    if (statePrompt && !autoPromptSentRef.current) {
      autoPromptSentRef.current = true;
      void sendQuestion(statePrompt);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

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
        incomeCategories,
        expenseCategories,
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
        incomeCategories,
        expenseCategories,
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

  const hasQuickAddContent = Boolean(
    quickInput.trim() || drafts.length > 0 || quickError || savedNotice
  );

  const handleResetQuickAdd = () => {
    setQuickInput('');
    setDrafts([]);
    setQuickError(null);
    setSavedNotice(null);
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
    <div className="space-y-4 sm:space-y-5">
      {/* Mobile AI Header (< sm) */}
      <div className="sm:hidden flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">
            <Sparkles className="w-3 h-3 shrink-0" />
            <span className="truncate">{financialCtx.bookName}</span>
          </div>
          <h1 className="font-display text-xl font-bold text-[var(--text)] tracking-tight truncate">
            Hisaably AI
          </h1>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setChatNote(null);
              }}
              aria-label="New Chat"
              className="h-9 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold text-[var(--text-secondary)] inline-flex items-center gap-1 shadow-xs active:scale-95 transition-transform"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfigOpen((v) => !v)}
            aria-label="AI Settings"
            className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center shadow-xs active:scale-95 transition-transform ${
              configOpen
                ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]'
            }`}
          >
            <Settings2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="hidden sm:block">
        <PageHeader
          title="Hisaably AI Workspace"
          subtitle={`Live financial coaching & multi-entry AI quick add for ${financialCtx.bookName}`}
          actions={
            <div className="flex items-center gap-2">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setChatNote(null);
                  }}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text)]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  New Chat
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfigOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                  configOpen
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text)]'
                }`}
              >
                <Settings2 className="w-3.5 h-3.5" />
                AI Settings
              </button>
            </div>
          }
        />
      </div>

      {/* Collapsible AI Provider Config Bar */}
      {configOpen && (
        <form
          onSubmit={handleSaveConfig}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3 shadow-xs animate-fade-slide"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Gemini API Base URL
              </label>
              <input
                type="url"
                value={cfgBase}
                onChange={(e) => setCfgBase(e.target.value)}
                placeholder="https://generativelanguage.googleapis.com"
                className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Model
              </label>
              <select
                value={cfgModel}
                onChange={(e) => setCfgModel(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-medium"
              >
                {AI_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                API Key
              </label>
              <input
                type="password"
                value={cfgKey}
                onChange={(e) => setCfgKey(e.target.value)}
                placeholder="AQ.Ab... or AIza..."
                className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-mono-num"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {cfgStatus ? (
              <div
                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                  cfgStatus.ok
                    ? 'bg-emerald-500/12 text-[var(--success)]'
                    : 'bg-amber-500/12 text-[var(--warning)]'
                }`}
              >
                {cfgStatus.text}
              </div>
            ) : (
              <span className="text-[11px] text-[var(--text-muted)]">
                Automatic Smart Local AI fallback is always active if Cloud AI is busy or offline.
              </span>
            )}
            <div className="flex items-center gap-2 ms-auto">
              <button
                type="button"
                onClick={() => {
                  const fresh = resetAiConfig();
                  setCfgBase(fresh.baseUrl);
                  setCfgKey(fresh.apiKey);
                  setCfgModel(fresh.model);
                  setCfgStatus({ ok: true, text: 'Reset to default Gemini settings.' });
                }}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text)]"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
              <button
                type="button"
                disabled={testingConn}
                onClick={() => void handleTestConnection()}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text)] disabled:opacity-50"
              >
                {testingConn ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Wifi className="w-3.5 h-3.5 text-[var(--primary)]" />
                )}
                Test API
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-[var(--primary)] text-white text-xs font-semibold"
              >
                <Check className="w-3.5 h-3.5" />
                Save Config
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Live Cashbook Context Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-3.5 shadow-xs">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Net Balance
          </div>
          <div className="text-base sm:text-lg font-bold font-mono-num text-[var(--text)] mt-0.5 truncate">
            {financialCtx.netCashText}
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-3.5 shadow-xs">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Month Cash In
          </div>
          <div className="text-base sm:text-lg font-bold font-mono-num text-[var(--success)] mt-0.5 truncate">
            +{financialCtx.monthInText}
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-3.5 shadow-xs">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Month Cash Out
          </div>
          <div className="text-base sm:text-lg font-bold font-mono-num text-[var(--danger)] mt-0.5 truncate">
            -{financialCtx.monthOutText}
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-3.5 shadow-xs">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Savings Rate
          </div>
          <div className="text-base sm:text-lg font-bold font-mono-num text-[var(--primary)] mt-0.5 truncate">
            {financialCtx.savingsRate}% · {financialCtx.dailyAvgSpendText}/d
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Segmented Switcher (< xl) */}
      <div className="xl:hidden grid grid-cols-2 p-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xs">
        <button
          type="button"
          onClick={() => setMobileAiTab('chat')}
          className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            mobileAiTab === 'chat'
              ? 'bg-[var(--primary)] text-white shadow-xs'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Ask Finance AI
        </button>
        <button
          type="button"
          onClick={() => setMobileAiTab('quick')}
          className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            mobileAiTab === 'quick'
              ? 'bg-[var(--primary)] text-white shadow-xs'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          <Wand2 className="w-3.5 h-3.5" />
          AI Quick Entry
          {drafts.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] font-bold">
              {drafts.length}
            </span>
          )}
        </button>
      </div>

      {/* Desktop 2-Column Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left (7 cols): Ask Finance AI Chat */}
        <div
          className={`${
            mobileAiTab === 'chat' ? 'flex' : 'hidden xl:flex'
          } xl:col-span-7 rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xs flex-col min-h-[440px] sm:min-h-[480px] max-h-[680px] overflow-hidden`}
        >
          <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </span>
              <div>
                <h2 className="font-display font-bold text-sm text-[var(--text)]">Ask Finance AI</h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  English, Somali, or Arabic · Grounded in live cashbook data
                </p>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="space-y-3 py-4">
                <div className="p-4 rounded-2xl bg-[var(--surface-elevated)]/70 border border-[var(--border)] text-xs text-[var(--text-secondary)] leading-relaxed">
                  Focused on <strong>Income, Expenses &amp; Financial Reports</strong> for <strong>{financialCtx.bookName}</strong>. Ask for a monthly Income vs Expense report, income source breakdown, or expense analysis.
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendQuestion(prompt)}
                      className="text-left p-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)] hover:bg-[var(--primary-soft)]/30 text-xs font-semibold text-[var(--text)] transition-all"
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
                    className={`max-w-[85%] px-4 py-3 rounded-2xl text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[var(--primary)] text-white rounded-br-md'
                        : 'bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text)] rounded-bl-md'
                    }`}
                  >
                    {m.content}
                  </div>
                  {m.role === 'assistant' && m.actions && m.actions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-1.5 max-w-[85%]">
                      {m.actions.map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          disabled={act.applied}
                          onClick={() => void handleRunAction(idx, act)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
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
                <Loader2 className="w-4 h-4 animate-spin text-[var(--primary)]" />
                <span>Analyzing your cashbook...</span>
              </div>
            )}

            {chatNote && (
              <div className="text-[11px] text-[var(--text-muted)] px-1">{chatNote}</div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion();
            }}
            className="p-3 border-t border-[var(--border)] flex items-center gap-2 bg-[var(--surface)]"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about your cashflow, or tell AI to add entry, budget, goal..."
              className="flex-1 h-10 px-4 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-xs sm:text-sm focus:outline-none focus:border-[var(--primary)]"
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
              className="h-10 px-4 rounded-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>

        {/* Right (5 cols): AI Quick Entry Panel */}
        <div
          className={`${
            mobileAiTab === 'quick' ? 'block' : 'hidden xl:block'
          } xl:col-span-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs space-y-3.5`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                <Wand2 className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display font-bold text-sm text-[var(--text)]">AI Quick Entry</h2>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  Type, speak, or scan a receipt photo — edit &amp; save in 1 click
                </p>
              </div>
            </div>
            {hasQuickAddContent && (
              <button
                type="button"
                onClick={handleResetQuickAdd}
                title="Reset AI Quick Entry"
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text)] shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>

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
              rows={4}
              value={quickInput}
              onChange={(e) => setQuickInput(e.target.value)}
              placeholder={'e.g.\nSpent 18.50 on lunch with EVC Plus\nReceived 450 salary into Bank'}
              className="w-full p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs sm:text-sm focus:outline-none focus:border-[var(--primary)] resize-none"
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
                <span>Scan Receipt</span>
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
                  d.kind === 'income' ? incomeCategories : expenseCategories;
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
      </div>
    </div>
  );
}
