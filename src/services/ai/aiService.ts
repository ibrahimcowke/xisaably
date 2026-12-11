import { Capacitor, CapacitorHttp } from '@capacitor/core';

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
  savingsRate: number;
  dailyAvgSpendText: string;
  entryCount: number;
  topCategories: Array<{ category: string; amount: number; amountText: string; pct: number }>;
  largestExpense?: { title: string; category: string; amountText: string; date: string };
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
  const amountMatch = clean.match(/(\d+(?:,\d{3})*(?:\.\d{1,2})?)/);
  if (!amountMatch) return null;
  const amount = Number(amountMatch[1].replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const lower = clean.toLowerCase();
  const isIncome =
    /\b(received|got|earned|salary|income|paid me|profit|bonus|deposit|sold|sale|helay|mushaar|dakhli|iib|faaiido|راتب|دخل|استلمت|ربح)\b/i.test(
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
    return lower.includes(wl) || (wl.includes('evc') && /\bevc\b/i.test(lower));
  });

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
    date: opts.today,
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

  if (/\b(spend|expense|outflow|kharash|مصروف)\b/i.test(q)) {
    const topLines =
      ctx.topCategories.length > 0
        ? ctx.topCategories
            .map((c, i) => `${i + 1}. ${c.category}: ${c.amountText} (${c.pct}%)`)
            .join('\n')
        : 'No expenses recorded this month yet.';
    return [
      `Spending Analysis — ${ctx.bookName} (${ctx.month})`,
      `• Total Cash Out: ${ctx.monthOutText} (avg ${ctx.dailyAvgSpendText}/day)`,
      `• Cash In: ${ctx.monthInText} | Net: ${ctx.monthNetText} (${ctx.savingsRate}% saved)`,
      '',
      `Top Spending Categories:`,
      topLines,
      ...(ctx.largestExpense
        ? [
            '',
            `Largest Expense: ${ctx.largestExpense.title} (${ctx.largestExpense.category}) — ${ctx.largestExpense.amountText} on ${ctx.largestExpense.date}.`,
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
    `Cashbook Overview — ${ctx.bookName} (${ctx.month})`,
    `• Net Balance: ${ctx.netCashText} (${ctx.entryCount} entries)`,
    `• This Month: In ${ctx.monthInText} | Out ${ctx.monthOutText} | Net ${ctx.monthNetText}`,
    `• Savings Rate: ${ctx.savingsRate}% | Daily Avg Spend: ${ctx.dailyAvgSpendText}`,
    ...(ctx.topCategories[0]
      ? [`• Top Expense Category: ${ctx.topCategories[0].category} (${ctx.topCategories[0].amountText}, ${ctx.topCategories[0].pct}%)`]
      : []),
    `• Open IOUs: Lent ${ctx.lentText} | Borrowed ${ctx.borrowedText}`,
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
  } else if (/\b(open|go to|show)\b.*\b(report|analytics|chart)\b/i.test(q)) {
    actions.push({
      id: `act_nav_${Date.now()}`,
      type: 'navigate',
      label: 'Open Reports',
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
  const systemPrompt = `You are Hisaably AI, a smart, action-capable personal finance assistant built into the Hisaably Cashbook app.
You can reply in English, Somali, or Arabic — match the user's language.
Keep answers concise, helpful, and directly grounded in the user's live cashbook data below. Never invent transactions.

APP INTERACTION CAPABILITY:
When the user asks to perform an action (log a transaction, set a monthly budget, create a savings goal, record an IOU, switch theme, switch cashbook, or open a screen), include one or more [ACTION]{...}[/ACTION] JSON blocks at the end of your reply using ONLY these schemas:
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
