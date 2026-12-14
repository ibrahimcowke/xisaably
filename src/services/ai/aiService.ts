import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { formatMoney } from '../../lib/formatting/money';
import { parseWalletAlert } from '../../walletSync/parser';
import type {
  Account,
  CashBook,
  CurrencyCode,
  PersonalBudget,
  PersonalDebt,
  PersonalGoal,
  PersonalTransaction,
} from '../../types/domain';

export interface AiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface AiProposedAction {
  id: string;
  type:
    | 'add_transaction'
    | 'set_budget'
    | 'create_goal'
    | 'add_iou'
    | 'navigate'
    | 'switch_theme'
    | 'switch_book'
    | 'create_wallet'
    | 'toggle_privacy';
  label: string;
  applied?: boolean;
  payload: Record<string, unknown>;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
  source?: 'cloud' | 'local';
  actions?: AiProposedAction[];
}

export interface ParsedTransactionDraft {
  kind: 'income' | 'expense' | 'transfer';
  title: string;
  amount: number;
  category: string;
  accountName?: string;
  date?: string;
  notes?: string;
  source: 'ai' | 'local';
}

export interface FinancialAiContext {
  bookName: string;
  currency: string;
  month: string;
  netCashText: string;
  monthIn: number;
  monthOut: number;
  monthInText: string;
  monthOutText: string;
  monthNetText: string;
  totalInText: string;
  totalOutText: string;
  totalNetText: string;
  last7InText: string;
  last7OutText: string;
  last7NetText: string;
  prevMonthInText: string;
  prevMonthOutText: string;
  incomeMoMPct: number | null;
  expenseMoMPct: number | null;
  incomeCount: number;
  expenseCount: number;
  savingsRate: number;
  dailyAvgSpendText: string;
  entryCount: number;
  topIncomeCategories: Array<{ category: string; amount: number; amountText: string; pct: number }>;
  topCategories: Array<{ category: string; amount: number; amountText: string; pct: number }>;
  largestIncome?: { title: string; category: string; amountText: string; date: string };
  largestExpense?: { title: string; category: string; amountText: string; date: string };
  monthlyReports: Array<{
    month: string;
    incomeText: string;
    expenseText: string;
    netText: string;
    savingsRate: number;
    count: number;
  }>;
  wallets: Array<{ name: string; balanceText: string }>;
  budgets: Array<{ category: string; spentText: string; limitText: string; pct: number }>;
  goals: Array<{ name: string; savedText: string; targetText: string; pct: number }>;
  lentText: string;
  borrowedText: string;
  recentTxLines: string[];
  availableBooks: Array<{ id: string; name: string }>;
  availableWallets: string[];
  incomeCategories: string[];
  expenseCategories: string[];
  today: string;
  snapshotText: string;
}

export function buildFinancialAiContext(params: {
  accounts: Account[];
  personalTransactions: PersonalTransaction[];
  personalBudgets: PersonalBudget[];
  personalGoals: PersonalGoal[];
  personalDebts: PersonalDebt[];
  cashBooks: CashBook[];
  activeBookId: string;
  currency: CurrencyCode;
  thisMonth: string;
  today: string;
  incomeCategories: string[];
  expenseCategories: string[];
}): FinancialAiContext {
  const {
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
  } = params;

  const bookTxs =
    activeBookId === 'all'
      ? personalTransactions
      : personalTransactions.filter((t) => (t.bookId || 'book_default') === activeBookId);

  const bookName =
    activeBookId === 'all'
      ? 'All Cashbooks'
      : cashBooks.find((b) => b.id === activeBookId)?.name || 'Personal Book';

  const monthTxs = bookTxs.filter((t) => t.date.startsWith(thisMonth));
  const monthIncomeTxs = monthTxs.filter((t) => t.kind === 'income');
  const monthExpenseTxs = monthTxs.filter((t) => t.kind === 'expense');

  const monthIn = monthIncomeTxs.reduce((s, t) => s + t.amount, 0);
  const monthOut = monthExpenseTxs.reduce((s, t) => s + t.amount, 0);
  const totalIn = bookTxs.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amount, 0);
  const totalOut = bookTxs.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0);
  const netCash = totalIn - totalOut;
  const savingsRate = monthIn > 0 ? Math.round(((monthIn - monthOut) / monthIn) * 100) : 0;
  const dayOfMonth = Math.max(1, new Date().getDate());
  const dailyAvg = Math.round(monthOut / dayOfMonth);

  const incTotals = new Map<string, number>();
  let largestIncTx: PersonalTransaction | undefined;
  for (const tx of monthIncomeTxs) {
    incTotals.set(tx.category, (incTotals.get(tx.category) || 0) + tx.amount);
    if (!largestIncTx || tx.amount > largestIncTx.amount) largestIncTx = tx;
  }

  const topIncomeCategories = [...incTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([category, amount]) => ({
      category,
      amount,
      amountText: formatMoney(amount, currency),
      pct: monthIn > 0 ? Math.round((amount / monthIn) * 100) : 0,
    }));

  const catTotals = new Map<string, number>();
  let largestExpTx: PersonalTransaction | undefined;
  for (const tx of monthExpenseTxs) {
    catTotals.set(tx.category, (catTotals.get(tx.category) || 0) + tx.amount);
    if (!largestExpTx || tx.amount > largestExpTx.amount) largestExpTx = tx;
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

  // Monthly Income vs Expense report (last 6 active months)
  const monthMap = new Map<string, { income: number; expense: number; count: number }>();
  for (const tx of bookTxs) {
    const m = tx.date.slice(0, 7);
    if (!m) continue;
    const prev = monthMap.get(m) || { income: 0, expense: 0, count: 0 };
    if (tx.kind === 'income') prev.income += tx.amount;
    else if (tx.kind === 'expense') prev.expense += tx.amount;
    prev.count += 1;
    monthMap.set(m, prev);
  }
  const monthlyReports = [...monthMap.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 6)
    .map(([month, m]) => ({
      month,
      incomeText: formatMoney(m.income, currency),
      expenseText: formatMoney(m.expense, currency),
      netText: formatMoney(m.income - m.expense, currency, { showSign: true }),
      savingsRate: m.income > 0 ? Math.round(((m.income - m.expense) / m.income) * 100) : 0,
      count: m.count,
    }));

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
  const totalInText = formatMoney(totalIn, currency);
  const totalOutText = formatMoney(totalOut, currency);
  const totalNetText = formatMoney(totalIn - totalOut, currency, { showSign: true });
  const dailyAvgSpendText = formatMoney(dailyAvg, currency);
  const lentText = formatMoney(lent, currency);
  const borrowedText = formatMoney(borrowed, currency);

  // Last 7 days Analytics snapshot
  const sevenDaysAgoDate = new Date(`${today}T00:00:00`);
  sevenDaysAgoDate.setDate(sevenDaysAgoDate.getDate() - 6);
  const sevenDaysAgoIso = sevenDaysAgoDate.toISOString().slice(0, 10);
  const last7Txs = bookTxs.filter((t) => t.date >= sevenDaysAgoIso && t.date <= today);
  const last7In = last7Txs.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amount, 0);
  const last7Out = last7Txs.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0);
  const last7InText = formatMoney(last7In, currency);
  const last7OutText = formatMoney(last7Out, currency);
  const last7NetText = formatMoney(last7In - last7Out, currency, { showSign: true });

  // Previous month MoM comparison
  const [curY, curM] = thisMonth.split('-').map(Number);
  const prevMonthDate = new Date(curY, (curM || 1) - 2, 1);
  const prevMonthStr = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;
  const prevMonthAgg = monthMap.get(prevMonthStr) || { income: 0, expense: 0, count: 0 };
  const prevMonthInText = formatMoney(prevMonthAgg.income, currency);
  const prevMonthOutText = formatMoney(prevMonthAgg.expense, currency);
  const incomeMoMPct =
    prevMonthAgg.income > 0 ? Math.round(((monthIn - prevMonthAgg.income) / prevMonthAgg.income) * 100) : null;
  const expenseMoMPct =
    prevMonthAgg.expense > 0 ? Math.round(((monthOut - prevMonthAgg.expense) / prevMonthAgg.expense) * 100) : null;

  const snapshotText = [
    `Active Cashbook: ${bookName} | Currency: ${currency} | Month: ${thisMonth}`,
    `All-Time Totals (${bookTxs.length} entries): Cash In ${totalInText} | Cash Out ${totalOutText} | Net ${totalNetText}`,
    `Last 7 Days: Income ${last7InText} | Expense ${last7OutText} | Net ${last7NetText}`,
    `This Month (${thisMonth}): Income ${monthInText} (${monthIncomeTxs.length} entries${incomeMoMPct !== null ? `, ${incomeMoMPct >= 0 ? '+' : ''}${incomeMoMPct}% vs ${prevMonthStr}` : ''}) | Expense ${monthOutText} (${monthExpenseTxs.length} entries${expenseMoMPct !== null ? `, ${expenseMoMPct >= 0 ? '+' : ''}${expenseMoMPct}% vs ${prevMonthStr}` : ''}) | Net ${monthNetText} | Savings Rate: ${savingsRate}% | Daily Avg Spend: ${dailyAvgSpendText}`,
    `Previous Month (${prevMonthStr}): Income ${prevMonthInText} | Expense ${prevMonthOutText}`,
    `Top Income Sources (${thisMonth}): ${topIncomeCategories.map((c) => `${c.category} ${c.amountText} (${c.pct}%)`).join(', ') || 'None'}`,
    `Top Expense Categories (${thisMonth}): ${topCategories.map((c) => `${c.category} ${c.amountText} (${c.pct}%)`).join(', ') || 'None'}`,
    `Monthly Income vs Expense Report (Last 6 Months): ${monthlyReports.map((r) => `${r.month}: In ${r.incomeText} / Out ${r.expenseText} / Net ${r.netText} (${r.savingsRate}% saved)`).join(' ; ') || 'No history'}`,
    `Monthly Budgets: ${budgets.map((b) => `${b.category} ${b.spentText}/${b.limitText} (${b.pct}%)`).join('; ') || 'None'}`,
    `Wallets: ${wallets.map((w) => `${w.name} (${w.balanceText})`).join(', ') || 'None'}`,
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
    totalInText,
    totalOutText,
    totalNetText,
    last7InText,
    last7OutText,
    last7NetText,
    prevMonthInText,
    prevMonthOutText,
    incomeMoMPct,
    expenseMoMPct,
    incomeCount: monthIncomeTxs.length,
    expenseCount: monthExpenseTxs.length,
    savingsRate,
    dailyAvgSpendText,
    entryCount: bookTxs.length,
    topIncomeCategories,
    topCategories,
    largestIncome: largestIncTx
      ? {
          title: largestIncTx.title,
          category: largestIncTx.category,
          amountText: formatMoney(largestIncTx.amount, currency),
          date: largestIncTx.date,
        }
      : undefined,
    largestExpense: largestExpTx
      ? {
          title: largestExpTx.title,
          category: largestExpTx.category,
          amountText: formatMoney(largestExpTx.amount, currency),
          date: largestExpTx.date,
        }
      : undefined,
    monthlyReports,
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
    incomeCategories,
    expenseCategories,
    today,
    snapshotText,
  };
}

export const AI_MODELS = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Verified Default)' },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
];

const LS_BASE = 'hisaably_ai_base_url';
const LS_KEY = 'hisaably_ai_api_key';
const LS_MODEL = 'hisaably_ai_model';

export function getAiConfig(): AiConfig {
  let lsBase = '';
  let lsKey = '';
  let lsModel = '';
  try {
    lsBase = localStorage.getItem(LS_BASE) || '';
    lsKey = localStorage.getItem(LS_KEY) || '';
    lsModel = localStorage.getItem(LS_MODEL) || '';

    // Purge legacy non-Gemini keys/URLs/models if previously saved
    if (lsBase.includes('laalaa.me')) {
      localStorage.removeItem(LS_BASE);
      lsBase = '';
    }
    if (lsKey.startsWith('sk-')) {
      localStorage.removeItem(LS_KEY);
      lsKey = '';
    }
    if (lsModel.startsWith('claude-')) {
      localStorage.removeItem(LS_MODEL);
      lsModel = '';
    }
  } catch {
    // ignore storage errors
  }

  return {
    baseUrl: (lsBase || import.meta.env.VITE_AI_BASE_URL || 'https://generativelanguage.googleapis.com')
      .trim()
      .replace(/\/+$/, ''),
    apiKey: (lsKey || import.meta.env.VITE_AI_API_KEY || '').trim(),
    model: (lsModel || import.meta.env.VITE_AI_MODEL || 'gemini-2.5-flash').trim(),
  };
}

export function saveAiConfig(patch: Partial<AiConfig>): void {
  try {
    if (patch.baseUrl !== undefined) {
      const clean = patch.baseUrl.trim().replace(/\/+$/, '');
      if (clean) localStorage.setItem(LS_BASE, clean);
      else localStorage.removeItem(LS_BASE);
    }
    if (patch.apiKey !== undefined) {
      const clean = patch.apiKey.trim();
      if (clean) localStorage.setItem(LS_KEY, clean);
      else localStorage.removeItem(LS_KEY);
    }
    if (patch.model !== undefined) {
      const clean = patch.model.trim();
      if (clean) localStorage.setItem(LS_MODEL, clean);
      else localStorage.removeItem(LS_MODEL);
    }
  } catch {
    // ignore storage errors
  }
}

export function resetAiConfig(): AiConfig {
  try {
    localStorage.removeItem(LS_BASE);
    localStorage.removeItem(LS_KEY);
    localStorage.removeItem(LS_MODEL);
  } catch {
    // ignore storage errors
  }
  return getAiConfig();
}

async function callGeminiMultimodal(
  cfg: AiConfig,
  promptText: string,
  imageBase64: string,
  mimeType: string
): Promise<string> {
  if (!cfg.apiKey && !Capacitor.isNativePlatform() && !import.meta.env.DEV) {
    throw new Error('Add your Gemini API key in AI Settings to use Receipt Photo Scanner.');
  }

  const model = 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    cfg.apiKey
  )}`;

  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: promptText },
          { inlineData: { mimeType, data: imageBase64 } },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 600,
    },
  };

  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.post({
      url,
      headers: { 'Content-Type': 'application/json' },
      data: body,
      connectTimeout: 15000,
      readTimeout: 25000,
    });
    const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
    if (res.status >= 200 && res.status < 300) {
      const text = data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || '')
        .join('')
        .trim();
      if (text) return text;
    }
    throw new Error(data?.error?.message || `Gemini Vision HTTP ${res.status}`);
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 24000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string };
    };
    if (res.ok) {
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
      if (text) return text;
    }
    throw new Error(data.error?.message || `Gemini Vision HTTP ${res.status}`);
  } finally {
    window.clearTimeout(timer);
  }
}

export async function scanReceiptImage(
  imageBase64: string,
  mimeType: string,
  opts: {
    currency: string;
    wallets: string[];
    incomeCategories: string[];
    expenseCategories: string[];
    today: string;
  }
): Promise<ParsedTransactionDraft[]> {
  const cfg = getAiConfig();
  const prompt = `You are a receipt, invoice, and mobile-money SMS screenshot extractor.
Inspect this image and extract the transaction(s) into a strict JSON array (no markdown).
Today's date: ${opts.today}. Currency: ${opts.currency}.
Available wallets: ${opts.wallets.join(', ')}.
Income categories: ${opts.incomeCategories.join(', ')}.
Expense categories: ${opts.expenseCategories.join(', ')}.
Return ONLY a JSON array:
[{"kind":"expense"|"income"|"transfer","title":"merchant or short description","amount":number,"category":"best matching category","accountName":"best matching wallet","date":"YYYY-MM-DD","notes":"optional receipt ref"}]`;

  const raw = await callGeminiMultimodal(cfg, prompt, imageBase64, mimeType);
  const jsonMatch = raw.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Could not read transaction details from that image.');
  const parsedRaw = JSON.parse(jsonMatch[0]);
  const list = Array.isArray(parsedRaw) ? parsedRaw : [parsedRaw];
  const drafts: ParsedTransactionDraft[] = [];
  for (const item of list as Array<Partial<ParsedTransactionDraft>>) {
    const amount = Number(item.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    drafts.push({
      kind:
        item.kind === 'income' || item.kind === 'expense' || item.kind === 'transfer'
          ? item.kind
          : 'expense',
      title: (item.title || 'Scanned Receipt').trim().slice(0, 80),
      amount,
      category: (item.category || 'Other').trim(),
      accountName: item.accountName || opts.wallets[0],
      date: item.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : opts.today,
      notes: item.notes?.trim() || undefined,
      source: 'ai',
    });
  }
  if (drafts.length === 0) {
    throw new Error('No valid amount found in the image.');
  }
  return drafts;
}

export async function testAiConnection(): Promise<{ ok: boolean; message: string }> {
  try {
    const reply = await callChatCompletion(
      [{ role: 'user', content: 'Reply with OK' }],
      { maxTokens: 12, temperature: 0 }
    );
    return { ok: true, message: `Connected (${getAiConfig().model}): "${reply.slice(0, 30)}"` };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Cloud AI provider is unavailable right now.',
    };
  }
}

async function callGeminiDirect(
  cfg: AiConfig,
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  options: { maxTokens?: number; temperature?: number }
): Promise<string> {
  if (!cfg.apiKey) {
    throw new Error('Add your Gemini API key in AI Settings (gear icon).');
  }

  const systemText = messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n')
    .trim();

  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const body = {
    ...(systemText ? { systemInstruction: { parts: [{ text: systemText }] } } : {}),
    contents,
    generationConfig: {
      temperature: options.temperature ?? 0.3,
      maxOutputTokens: options.maxTokens ?? 700,
    },
  };

  const models = [
    cfg.model.startsWith('gemini-') ? cfg.model : 'gemini-2.5-flash',
    'gemini-2.5-flash',
  ].filter((v, i, arr) => arr.indexOf(v) === i);

  let lastErr = 'Gemini service is temporarily unavailable.';
  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;

    if (Capacitor.isNativePlatform()) {
      const res = await CapacitorHttp.post({
        url,
        headers: { 'Content-Type': 'application/json' },
        data: body,
        connectTimeout: 12000,
        readTimeout: 18000,
      });
      const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
      if (res.status >= 200 && res.status < 300) {
        const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('').trim();
        if (text) return text;
      }
      lastErr = data?.error?.message || `Gemini HTTP ${res.status}`;
      if (res.status !== 403 && res.status !== 404 && res.status !== 429 && res.status !== 503) break;
    } else {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 16000);
      try {
        const res = await fetch(url, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = (await res.json().catch(() => ({}))) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          error?: { message?: string };
        };
        if (res.ok) {
          const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
          if (text) return text;
        }
        lastErr = data.error?.message || `Gemini HTTP ${res.status}`;
        if (res.status !== 403 && res.status !== 404 && res.status !== 429 && res.status !== 503) break;
      } finally {
        window.clearTimeout(timer);
      }
    }
  }
  if (/permission denied/i.test(lastErr)) {
    const keyHint = cfg.apiKey ? `${cfg.apiKey.slice(0, 6)}...` : 'empty';
    throw new Error(
      `Permission denied (key: ${keyHint}). Ensure this key has "Generative Language API" enabled in Google AI Studio, or click Reset.`
    );
  }
  throw new Error(lastErr);
}

async function callChatCompletion(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  options: { maxTokens?: number; temperature?: number } = {}
): Promise<string> {
  const cfg = getAiConfig();

  // Direct Gemini REST call on Native Android, Local Dev, or whenever client key is present
  if (Capacitor.isNativePlatform() || import.meta.env.DEV || Boolean(cfg.apiKey)) {
    return callGeminiDirect(cfg, messages, options);
  }

  // Vercel production fallback via /api/ai serverless proxy (uses server env GEMINI_API_KEY)
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 16000);
  try {
    const res = await fetch('/api/ai', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: cfg.model || 'gemini-2.5-flash',
        messages,
        max_tokens: options.maxTokens ?? 650,
        temperature: options.temperature ?? 0.3,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errField = (data as { error?: unknown })?.error;
      const msg =
        typeof errField === 'string'
          ? errField
          : (errField as { message?: string } | undefined)?.message || `Gemini HTTP ${res.status}`;
      throw new Error(msg);
    }

    const content = (data as { choices?: Array<{ message?: { content?: string } }> })?.choices?.[0]
      ?.message?.content;
    if (!content) {
      throw new Error('Gemini returned an empty response.');
    }
    return content.trim();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Gemini request timed out.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Smart local offline/fallback parser supporting English, Somali, and Arabic.
 */
export function localParseTransaction(
  input: string,
  opts: { wallets: string[]; incomeCategories: string[]; expenseCategories: string[]; today: string }
): ParsedTransactionDraft | null {
  const clean = input.trim();
  if (!clean) return null;

  // Smart paste: recognize Salaam Bank, EVC Plus (192), e-Dahab, and JEEB (898) SMS directly
  const sms = parseWalletAlert(clean);
  if (sms.provider !== 'UNKNOWN' && sms.direction !== 'UNKNOWN' && sms.amount && sms.amount > 0) {
    const smsKind: ParsedTransactionDraft['kind'] = sms.direction === 'IN' ? 'income' : 'expense';
    const providerHint =
      sms.provider === 'SALAAM_BANK'
        ? 'salaam'
        : sms.provider === 'EVC_PLUS'
          ? 'evc'
          : sms.provider === 'JEEB'
            ? 'jeeb'
            : 'edahab';
    const matchedSmsWallet = opts.wallets.find((w) => w.toLowerCase().includes(providerHint)) || opts.wallets[0];
    const pool = smsKind === 'income' ? opts.incomeCategories : opts.expenseCategories;
    const providerTitle =
      sms.counterpartyName ||
      sms.counterpartyPhone ||
      (sms.provider === 'SALAAM_BANK'
        ? 'Salaam Bank'
        : sms.provider === 'EVC_PLUS'
          ? 'EVC Plus'
          : sms.provider === 'JEEB'
            ? 'JEEB'
            : 'e-Dahab');
    return {
      kind: smsKind,
      title: providerTitle,
      amount: sms.amount,
      category: pool[0] || (smsKind === 'income' ? 'Other Income' : 'Other'),
      accountName: matchedSmsWallet,
      date: opts.today,
      notes: sms.referenceId ? `Ref: ${sms.referenceId}` : undefined,
      source: 'local',
    };
  }

  const amountMatch = clean.match(/(\d+(?:,\d{3})*(?:\.\d{1,2})?)/);
  if (!amountMatch) return null;
  const amount = Number(amountMatch[1].replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const lower = clean.toLowerCase();
  const isIncome =
    /\b(received|got|earned|salary|income|paid me|profit|bonus|deposit|sold|sale|helay|ka heshay|mushaar|dakhli|iib|faaiido|راتب|دخل|استلمت|ربح)\b/i.test(
      lower
    );
  const isTransfer = /\b(transfer|moved|sent to wallet|wareeji|u dir|تحويل)\b/i.test(lower);
  const kind: ParsedTransactionDraft['kind'] = isTransfer
    ? 'transfer'
    : isIncome
      ? 'income'
      : 'expense';

  const matchedWallet = opts.wallets.find((w) => {
    const wl = w.toLowerCase();
    return (
      lower.includes(wl) ||
      (wl.includes('evc') && /\b(evc|192)\b/i.test(lower)) ||
      (wl.includes('jeeb') && /\b(jeeb|898)\b/i.test(lower)) ||
      (wl.includes('edahab') && /e-?dahab/i.test(lower)) ||
      (wl.includes('salaam') && /\bsalaam\b/i.test(lower))
    );
  });

  // Relative date detection (yesterday / shalay)
  let txDate = opts.today;
  if (/\b(yesterday|shalay|أمس)\b/i.test(lower)) {
    const d = new Date(`${opts.today}T00:00:00`);
    d.setDate(d.getDate() - 1);
    txDate = d.toISOString().slice(0, 10);
  }

  const keywordCatMap: Array<[RegExp, string]> = [
    [/\b(lunch|dinner|breakfast|coffee|tea|food|grocer|restaurant|qado|casho|shaah|cunto|مطعم|طعام|غداء|قهوة)\b/i, 'Food & Dining'],
    [/\b(rent|house|apartment|kire|guri|إيجار)\b/i, 'Rent & Housing'],
    [/\b(uber|taxi|bajaj|fuel|gas|bus|transport|gaadiid|shidaal|مواصلات|بنزين)\b/i, 'Transport'],
    [/\b(electric|water|wifi|internet|bill|phone|koronto|biyo|فاتورة|انترنت)\b/i, 'Utilities & Bills'],
    [/\b(medicine|doctor|hospital|pharmacy|health|caafimaad|dawo|صحة|دواء)\b/i, 'Health & Medical'],
    [/\b(clothes|shirt|shoes|shop|shopping|dhar|kabaha|تسوق)\b/i, 'Shopping'],
    [/\b(school|tuition|course|book|waxbarasho|مدرسة|كتب)\b/i, 'Education'],
    [/\b(salary|wage|payroll|mushaar|راتب)\b/i, 'Salary'],
    [/\b(business|shop|sale|client|freelance|ganacsi|تجارة)\b/i, 'Business / Freelance'],
    [/\b(gift|family|send|hadye|qoys|هدية)\b/i, kind === 'income' ? 'Gifts & Support' : 'Family & Gifts'],
  ];

  const pool = kind === 'income' ? opts.incomeCategories : opts.expenseCategories;
  let matchedCat =
    keywordCatMap.find(([rx]) => rx.test(lower))?.[1] ||
    pool.find((c) => lower.includes(c.toLowerCase().split(' ')[0]));

  if (!matchedCat || (kind !== 'transfer' && !pool.includes(matchedCat))) {
    matchedCat =
      pool.find((c) => matchedCat && c.toLowerCase().includes(matchedCat.toLowerCase().split(' ')[0])) ||
      (kind === 'income' ? pool[0] || 'Other Income' : pool[0] || 'Other Expense');
  }

  const title = clean
    .replace(/\$?\d+(?:,\d{3})*(?:\.\d{1,2})?/g, '')
    .replace(
      /\b(spent|paid|bought|received|got|on|for|with|from|into|using|usd|sos|kes|etb|eur|gbp|evc plus|evc|cash|bank|waxaan|ku|iibsaday|helay)\b/gi,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();

  return {
    kind,
    title: title ? title.charAt(0).toUpperCase() + title.slice(1, 60) : matchedCat,
    amount,
    category: kind === 'transfer' ? 'Transfer' : matchedCat,
    accountName: matchedWallet || opts.wallets[0],
    date: txDate,
    source: 'local',
  };
}

export async function parseNaturalTransactions(
  input: string,
  opts: {
    currency: string;
    wallets: string[];
    incomeCategories: string[];
    expenseCategories: string[];
    today: string;
  }
): Promise<ParsedTransactionDraft[]> {
  const lines = input
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const systemPrompt = `You extract one or more financial transactions from user text (English, Somali, or Arabic) into a strict JSON array.
Today's date: ${opts.today}. Currency: ${opts.currency}.
Available wallets: ${opts.wallets.join(', ')}.
Income categories: ${opts.incomeCategories.join(', ')}.
Expense categories: ${opts.expenseCategories.join(', ')}.
Return ONLY a valid JSON array (no markdown) of objects:
[{"kind":"income"|"expense"|"transfer","title":"short title","amount":number,"category":"best matching category","accountName":"best matching wallet","date":"YYYY-MM-DD","notes":"optional"}]`;

  try {
    const raw = await callChatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: input },
      ],
      { maxTokens: 400, temperature: 0.1 }
    );
    const jsonMatch = raw.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Could not parse AI JSON');
    const parsedRaw = JSON.parse(jsonMatch[0]);
    const list = Array.isArray(parsedRaw) ? parsedRaw : [parsedRaw];
    const drafts: ParsedTransactionDraft[] = [];
    for (const item of list as Array<Partial<ParsedTransactionDraft>>) {
      const amount = Number(item.amount);
      if (!Number.isFinite(amount) || amount <= 0) continue;
      drafts.push({
        kind:
          item.kind === 'income' || item.kind === 'expense' || item.kind === 'transfer'
            ? item.kind
            : 'expense',
        title: (item.title || input).trim().slice(0, 80),
        amount,
        category: (item.category || 'Other Expense').trim(),
        accountName: item.accountName || opts.wallets[0],
        date: item.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date) ? item.date : opts.today,
        notes: item.notes?.trim() || undefined,
        source: 'ai',
      });
    }
    if (drafts.length > 0) return drafts;
    throw new Error('No valid entries returned by AI');
  } catch {
    const localDrafts = lines
      .map((line) => localParseTransaction(line, opts))
      .filter((d): d is ParsedTransactionDraft => Boolean(d));
    if (localDrafts.length > 0) return localDrafts;
    throw new Error('Please include an amount (e.g. "Spent 18.50 on lunch with EVC Plus").');
  }
}

/**
 * Smart Local Financial Advisor fallback so Ask Finance AI always gives accurate,
 * instant answers grounded in live Cashbook numbers even if the cloud API returns 503 or is offline.
 */
function buildLocalFinancialReply(question: string, ctx: FinancialAiContext): string {
  const q = question.toLowerCase();

  if (/\b(report|summary|statement|trend|compare|monthly|warbixin|تقرير|ملخص)\b/i.test(q)) {
    const incLines =
      ctx.topIncomeCategories.length > 0
        ? ctx.topIncomeCategories.map((c, i) => `  ${i + 1}. ${c.category}: +${c.amountText} (${c.pct}%)`)
        : ['  No income recorded this month yet.'];
    const expLines =
      ctx.topCategories.length > 0
        ? ctx.topCategories.map((c, i) => `  ${i + 1}. ${c.category}: -${c.amountText} (${c.pct}%)`)
        : ['  No expenses recorded this month yet.'];
    const trendLines =
      ctx.monthlyReports.length > 0
        ? ctx.monthlyReports.map(
            (r) => `• ${r.month}: In +${r.incomeText} | Out -${r.expenseText} | Net ${r.netText} (${r.savingsRate}% saved)`
          )
        : ['• No monthly history yet.'];

    return [
      `Income & Expense Report — ${ctx.bookName}`,
      `This Month (${ctx.month}):`,
      `• Total Income: +${ctx.monthInText} (${ctx.incomeCount} entries)`,
      `• Total Expenses: -${ctx.monthOutText} (${ctx.expenseCount} entries · ${ctx.dailyAvgSpendText}/day)`,
      `• Net Cash Flow: ${ctx.monthNetText} (${ctx.savingsRate}% savings rate)`,
      '',
      `All-Time Totals (${ctx.entryCount} entries):`,
      `• Cash In: +${ctx.totalInText} | Cash Out: -${ctx.totalOutText} | Net: ${ctx.totalNetText}`,
      '',
      `Top Income Sources (${ctx.month}):`,
      ...incLines,
      '',
      `Top Expense Categories (${ctx.month}):`,
      ...expLines,
      '',
      `Monthly Trend:`,
      ...trendLines,
    ].join('\n');
  }

  if (/\b(income|earn|salary|revenue|cash in|dakhli|مبيعات|دخل|راتب)\b/i.test(q)) {
    const incLines =
      ctx.topIncomeCategories.length > 0
        ? ctx.topIncomeCategories
            .map((c, i) => `${i + 1}. ${c.category}: +${c.amountText} (${c.pct}%)`)
            .join('\n')
        : 'No income recorded this month yet.';
    return [
      `Income Analysis — ${ctx.bookName} (${ctx.month})`,
      `• Month Cash In: +${ctx.monthInText} across ${ctx.incomeCount} entries`,
      `• All-Time Cash In: +${ctx.totalInText}`,
      `• Net After Expenses: ${ctx.monthNetText} (${ctx.savingsRate}% saved)`,
      '',
      `Top Income Sources:`,
      incLines,
      ...(ctx.largestIncome
        ? [
            '',
            `Largest Income: ${ctx.largestIncome.title} (${ctx.largestIncome.category}) — +${ctx.largestIncome.amountText} on ${ctx.largestIncome.date}.`,
          ]
        : []),
    ].join('\n');
  }

  if (/\b(spend|expense|outflow|cash out|cut|kharash|مصروف)\b/i.test(q)) {
    const topLines =
      ctx.topCategories.length > 0
        ? ctx.topCategories
            .map((c, i) => `${i + 1}. ${c.category}: -${c.amountText} (${c.pct}%)`)
            .join('\n')
        : 'No expenses recorded this month yet.';
    return [
      `Expense Analysis — ${ctx.bookName} (${ctx.month})`,
      `• Month Cash Out: -${ctx.monthOutText} across ${ctx.expenseCount} entries (avg ${ctx.dailyAvgSpendText}/day)`,
      `• Month Cash In: +${ctx.monthInText} | Net: ${ctx.monthNetText} (${ctx.savingsRate}% saved)`,
      '',
      `Top Expense Categories:`,
      topLines,
      ...(ctx.largestExpense
        ? [
            '',
            `Largest Expense: ${ctx.largestExpense.title} (${ctx.largestExpense.category}) — -${ctx.largestExpense.amountText} on ${ctx.largestExpense.date}.`,
          ]
        : []),
    ].join('\n');
  }

  if (/\b(save|saving|cut|reduce|20%|keyd|توفير|ادخار)\b/i.test(q)) {
    const top2 = ctx.topCategories.slice(0, 2);
    const tips =
      top2.length > 0
        ? top2
            .map(
              (c) =>
                `• Trim ${c.category} (${c.amountText}) by 20% to keep more cash each month.`
            )
            .join('\n')
        : '• Start by logging your daily expenses so I can identify the biggest savings areas.';
    return [
      `Savings Plan (${ctx.month})`,
      `• Current Savings Rate: ${ctx.savingsRate}% (In ${ctx.monthInText} vs Out ${ctx.monthOutText})`,
      `• Daily Average Spend: ${ctx.dailyAvgSpendText}/day`,
      '',
      `Actionable Next Steps:`,
      tips,
      `• Set monthly budgets for your top 2–3 categories in the Budgets tab to get automatic 80% alerts.`,
    ].join('\n');
  }

  if (/\b(budget|limit|over|miisaaniyad|ميزانية)\b/i.test(q)) {
    if (ctx.budgets.length === 0) {
      return [
        `No Monthly Budgets Set Yet`,
        `You spent ${ctx.monthOutText} so far in ${ctx.month}.`,
        ...(ctx.topCategories.length > 0
          ? [
              `Recommended starter budgets based on your spending:`,
              ...ctx.topCategories.slice(0, 3).map((c) => `• ${c.category}: currently ${c.amountText}`),
            ]
          : []),
        `Open the Budgets tab to set monthly limits and unlock automatic warnings.`,
      ].join('\n');
    }
    const alerts = ctx.budgets.filter((b) => b.pct >= 80);
    return [
      `Monthly Budget Health (${ctx.month})`,
      ...ctx.budgets.map((b) => `• ${b.category}: ${b.spentText} / ${b.limitText} (${b.pct}%)`),
      '',
      alerts.length > 0
        ? `Watch out: ${alerts.map((a) => `${a.category} (${a.pct}%)`).join(', ')} need attention.`
        : `All budgets are currently under 80% — great discipline!`,
    ].join('\n');
  }

  if (/\b(wallet|account|iou|debt|goal|deyn|jeeb|محفظة|ديون|أهداف)\b/i.test(q)) {
    return [
      `Wallets, Goals & IOUs — ${ctx.bookName}`,
      `• Net Cash Balance: ${ctx.netCashText}`,
      '',
      `Wallets:`,
      ...(ctx.wallets.length > 0
        ? ctx.wallets.map((w) => `• ${w.name}: ${w.balanceText}`)
        : ['• No wallets added yet.']),
      '',
      `Savings Goals: ${ctx.goals.length > 0 ? ctx.goals.map((g) => `${g.name} (${g.savedText}/${g.targetText}, ${g.pct}%)`).join(', ') : 'None yet'}`,
      `Open IOUs: Lent ${ctx.lentText} | Borrowed ${ctx.borrowedText}`,
    ].join('\n');
  }

  return [
    `Income, Expense & Report Summary — ${ctx.bookName} (${ctx.month})`,
    `• Month Income: +${ctx.monthInText} (${ctx.incomeCount}) | Month Expense: -${ctx.monthOutText} (${ctx.expenseCount})`,
    `• Month Net: ${ctx.monthNetText} | Savings Rate: ${ctx.savingsRate}% | Daily Avg Spend: ${ctx.dailyAvgSpendText}`,
    `• All-Time: In +${ctx.totalInText} | Out -${ctx.totalOutText} | Net ${ctx.totalNetText}`,
    ...(ctx.topIncomeCategories[0]
      ? [`• Top Income Source: ${ctx.topIncomeCategories[0].category} (+${ctx.topIncomeCategories[0].amountText}, ${ctx.topIncomeCategories[0].pct}%)`]
      : []),
    ...(ctx.topCategories[0]
      ? [`• Top Expense Category: ${ctx.topCategories[0].category} (-${ctx.topCategories[0].amountText}, ${ctx.topCategories[0].pct}%)`]
      : []),
  ].join('\n');
}

function parseActionsFromReply(
  raw: string,
  ctx: FinancialAiContext
): { cleanText: string; actions: AiProposedAction[] } {
  const actions: AiProposedAction[] = [];
  const cleanText = raw
    .replace(/\[ACTION\]([\s\S]*?)\[\/ACTION\]/gi, (_full, jsonStr: string) => {
      try {
        const parsed = JSON.parse(jsonStr.trim()) as {
          type?: AiProposedAction['type'];
          label?: string;
          payload?: Record<string, unknown>;
        };
        if (parsed.type && parsed.payload) {
          actions.push({
            id: `act_${Date.now()}_${actions.length}`,
            type: parsed.type,
            label: parsed.label || 'Apply Action',
            payload: parsed.payload,
          });
        }
      } catch {
        // ignore malformed action block
      }
      return '';
    })
    .trim();

  // Also detect simple local navigation/theme intents if Gemini didn't emit an action
  return { cleanText, actions: actions.slice(0, 3) };
  void ctx;
}

function detectLocalActions(question: string, ctx: FinancialAiContext): AiProposedAction[] {
  const q = question.toLowerCase();
  const actions: AiProposedAction[] = [];

  if (/\b(open|go to|show)\b.*\b(budget|budgets)\b/i.test(q)) {
    actions.push({
      id: `act_nav_${Date.now()}`,
      type: 'navigate',
      label: 'Open Monthly Budgets',
      payload: { path: '/budgets' },
    });
  } else if (/\b(open|go to|show)\b.*\b(transaction|ledger|history)\b/i.test(q)) {
    actions.push({
      id: `act_nav_${Date.now()}`,
      type: 'navigate',
      label: 'Open Transactions',
      payload: { path: '/transactions' },
    });
  } else if (/\b(open|go to|show)\b.*\b(goal|iou|debt)\b/i.test(q)) {
    actions.push({
      id: `act_nav_${Date.now()}`,
      type: 'navigate',
      label: 'Open Goals & IOUs',
      payload: { path: '/goals' },
    });
  } else if (/\b(open|go to|show|generate|view)\b.*\b(report|analytics|chart|trend)\b/i.test(q)) {
    actions.push({
      id: `act_nav_${Date.now()}`,
      type: 'navigate',
      label: 'Open Full Reports',
      payload: { path: '/analytics' },
    });
  } else if (/\b(open|go to|show)\b.*\b(setting|profile|theme)\b/i.test(q)) {
    actions.push({
      id: `act_nav_${Date.now()}`,
      type: 'navigate',
      label: 'Open Settings',
      payload: { path: '/settings' },
    });
  }

  // Budget creation intent: "set budget 200 for Food"
  const budgetMatch = q.match(/budget\s+(?:of\s+)?\$?(\d+(?:\.\d+)?)\s+(?:for|on)\s+([a-z &]+)/i);
  if (budgetMatch) {
    const amt = Number(budgetMatch[1]);
    const catGuess = budgetMatch[2].trim();
    const matchedCat =
      ctx.expenseCategories.find((c) => c.toLowerCase().includes(catGuess.toLowerCase())) ||
      catGuess;
    if (Number.isFinite(amt) && amt > 0) {
      actions.push({
        id: `act_bud_${Date.now()}`,
        type: 'set_budget',
        label: `Set ${matchedCat} budget to ${amt} ${ctx.currency}`,
        payload: { category: matchedCat, amount: amt },
      });
    }
  }

  // Transaction intent inside chat: "spent 15 on coffee"
  if (/^\s*(spent|paid|bought|received|got|add|log|record)\b/i.test(q)) {
    const parsed = localParseTransaction(question, {
      wallets: ctx.availableWallets,
      incomeCategories: ctx.incomeCategories,
      expenseCategories: ctx.expenseCategories,
      today: ctx.today,
    });
    if (parsed) {
      actions.push({
        id: `act_tx_${Date.now()}`,
        type: 'add_transaction',
        label: `Save ${parsed.kind === 'income' ? '+' : '-'}${parsed.amount} ${ctx.currency} (${parsed.title})`,
        payload: { ...parsed },
      });
    }
  }

  return actions;
}

export async function askFinancialAssistant(
  question: string,
  ctx: FinancialAiContext,
  history: AiChatMessage[]
): Promise<{ content: string; source: 'cloud' | 'local'; note?: string; actions?: AiProposedAction[] }> {
  const systemPrompt = `You are Hisaably AI, a focused personal finance analyst specializing in INCOME, EXPENSES, and FINANCIAL REPORTS inside the Hisaably Cashbook app.
You can reply in English, Somali, or Arabic — match the user's language.
Keep answers concise, structured, and strictly grounded in the user's live cashbook data below. Never invent transactions or numbers.

CORE FOCUS (INCOME, EXPENSES & REPORTS):
1. Income Analysis: Highlight total Cash In, top income sources (category + % share), largest income entry, and income consistency.
2. Expense Analysis: Highlight total Cash Out, top spending categories (category + % share), daily average burn, largest expense, and specific areas to trim.
3. Financial Reports: When asked for a report, summary, or trend, present a clean structured report with:
   - This Month: Income vs Expense vs Net Cash Flow & Savings Rate
   - All-Time Totals: Cash In, Cash Out, Net Balance
   - Top Income Sources & Top Expense Categories
   - Month-over-Month Trend (from the 6-month report data)
   - Clear 1–2 actionable next steps.

APP INTERACTION CAPABILITY:
When the user asks to perform an action (log income/expense, open Reports/Transactions, set a budget, create a goal, record an IOU, switch theme, or switch cashbook), include one or more [ACTION]{...}[/ACTION] JSON blocks at the end of your reply using ONLY these schemas:
- Log transaction: [ACTION]{"type":"add_transaction","label":"Save $15 Coffee (Cash Out)","payload":{"kind":"expense","title":"Coffee","amount":15,"category":"Coffee & Tea","accountName":"Cash","date":"${ctx.today}"}}[/ACTION]
- Set budget: [ACTION]{"type":"set_budget","label":"Set Groceries budget to $250","payload":{"category":"Groceries","amount":250}}[/ACTION]
- Create goal: [ACTION]{"type":"create_goal","label":"Create Emergency Fund ($1,000)","payload":{"name":"Emergency Fund","targetAmount":1000,"savedAmount":0}}[/ACTION]
- Add IOU: [ACTION]{"type":"add_iou","label":"Record Lent $50 to Ali","payload":{"direction":"lent","personName":"Ali","amount":50}}[/ACTION]
- Open screen: [ACTION]{"type":"navigate","label":"Open Monthly Budgets","payload":{"path":"/budgets"}}[/ACTION] (paths: "/", "/transactions", "/budgets", "/goals", "/analytics", "/settings")
- Switch theme: [ACTION]{"type":"switch_theme","label":"Switch to Midnight Navy","payload":{"theme":"midnight"}}[/ACTION] (themes: cream, light, ocean, emerald, lavender, rose, sunset, dark, midnight, forest, amoled, royal)
- Switch cashbook: [ACTION]{"type":"switch_book","label":"Switch to Mohamed","payload":{"bookId":"..."}}[/ACTION]
- Create wallet: [ACTION]{"type":"create_wallet","label":"Add Zaad Wallet","payload":{"name":"Zaad","type":"mobile_money"}}[/ACTION]
- Toggle Privacy Mode: [ACTION]{"type":"toggle_privacy","label":"Toggle Privacy Mode","payload":{"hide":true}}[/ACTION]

Available Cashbooks: ${ctx.availableBooks.map((b) => `${b.name} (${b.id})`).join(', ')}
Available Wallets: ${ctx.availableWallets.join(', ')}
Expense Categories: ${ctx.expenseCategories.join(', ')}
Income Categories: ${ctx.incomeCategories.join(', ')}

USER CASHBOOK SNAPSHOT:
${ctx.snapshotText}

RECENT TRANSACTIONS (newest first):
${ctx.recentTxLines.length > 0 ? ctx.recentTxLines.join('\n') : 'No recent entries.'}`;

  const recentHistory = history.slice(-6).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  try {
    const raw = await callChatCompletion(
      [
        { role: 'system', content: systemPrompt },
        ...recentHistory,
        { role: 'user', content: question },
      ],
      { maxTokens: 750, temperature: 0.3 }
    );
    const { cleanText, actions } = parseActionsFromReply(raw, ctx);
    return {
      content: cleanText || raw,
      source: 'cloud',
      actions: actions.length > 0 ? actions : detectLocalActions(question, ctx),
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Cloud AI busy';
    const localActions = detectLocalActions(question, ctx);
    return {
      content: buildLocalFinancialReply(question, ctx),
      source: 'local',
      note: `Answered with Smart Local AI (${reason})`,
      actions: localActions,
    };
  }
}
