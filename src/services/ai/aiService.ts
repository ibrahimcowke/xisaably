import { Capacitor, CapacitorHttp } from '@capacitor/core';

export interface AiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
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

export const AI_MODELS = [
  { id: 'claude-haiku-5.5', label: 'Claude Haiku 5.5 (Fast)' },
  { id: 'claude-sonnet-5.5', label: 'Claude Sonnet 5.5 (Balanced)' },
  { id: 'claude-sonnet-5', label: 'Claude Sonnet 5' },
  { id: 'claude-opus-5.5', label: 'Claude Opus 5.5 (Deep)' },
  { id: 'claude-fable-5.2', label: 'Claude Fable 5.2' },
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
  } catch {
    // ignore storage errors
  }

  return {
    baseUrl: (lsBase || import.meta.env.VITE_AI_BASE_URL || 'https://api.laalaa.me')
      .trim()
      .replace(/\/+$/, ''),
    apiKey: (lsKey || import.meta.env.VITE_AI_API_KEY || '').trim(),
    model: (lsModel || import.meta.env.VITE_AI_MODEL || 'claude-haiku-5.5').trim(),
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

export function isAiConfigured(): boolean {
  const cfg = getAiConfig();
  return Boolean(cfg.baseUrl && cfg.apiKey);
}

async function callChatCompletion(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  options: { maxTokens?: number; temperature?: number } = {}
): Promise<string> {
  const cfg = getAiConfig();
  const payload = {
    model: cfg.model || 'claude-haiku-5.5',
    messages,
    max_tokens: options.maxTokens ?? 650,
    temperature: options.temperature ?? 0.3,
  };

  // Native Android / iOS: use CapacitorHttp to bypass WebView CORS directly
  if (Capacitor.isNativePlatform()) {
    if (!cfg.apiKey) {
      throw new Error('Add your AI API key in the AI settings (gear icon) to enable AI.');
    }
    const fallbacks = [cfg.model, 'claude-haiku-5.5', 'claude-sonnet-5.5', 'claude-sonnet-5'].filter(
      (v, i, arr) => v && arr.indexOf(v) === i
    );
    let lastErr = 'AI service is temporarily unavailable.';
    for (const model of fallbacks) {
      const res = await CapacitorHttp.post({
        url: `${cfg.baseUrl}/v1/chat/completions`,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        data: { ...payload, model },
        connectTimeout: 20000,
        readTimeout: 25000,
      });

      const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
      if (res.status >= 200 && res.status < 300) {
        const text = data?.choices?.[0]?.message?.content;
        if (typeof text === 'string' && text.trim()) return text.trim();
      }
      lastErr = data?.error?.message || `AI returned HTTP ${res.status}`;
      if (res.status !== 503 && res.status !== 429 && res.status !== 404) break;
    }
    throw new Error(lastErr);
  }

  // Web / Vercel: call our /api/ai serverless proxy (avoids browser CORS)
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 28000);
  try {
    const res = await fetch('/api/ai', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.apiKey ? { 'x-ai-api-key': cfg.apiKey } : {}),
        ...(cfg.baseUrl ? { 'x-ai-base-url': cfg.baseUrl } : {}),
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (data as { error?: string | { message?: string } })?.error
          ? typeof (data as { error: unknown }).error === 'string'
            ? (data as { error: string }).error
            : ((data as { error: { message?: string } }).error.message || `AI HTTP ${res.status}`)
          : `AI request failed (${res.status})`
      );
    }

    const content = (data as { choices?: Array<{ message?: { content?: string } }> })?.choices?.[0]
      ?.message?.content;
    if (!content) {
      throw new Error('AI returned an empty response.');
    }
    return content.trim();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('AI request timed out. Please try again.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Fast offline fallback parser when AI provider is offline or busy.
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
    /\b(received|got|earned|salary|income|paid me|profit|bonus|deposit|helay|mushaar|dakhli|راتب|دخل)\b/i.test(
      lower
    );
  const isTransfer = /\b(transfer|moved|sent to wallet|wareeji|تحويل)\b/i.test(lower);
  const kind: ParsedTransactionDraft['kind'] = isTransfer
    ? 'transfer'
    : isIncome
      ? 'income'
      : 'expense';

  const matchedWallet = opts.wallets.find((w) => lower.includes(w.toLowerCase()));
  const pool = kind === 'income' ? opts.incomeCategories : opts.expenseCategories;
  const matchedCat =
    pool.find((c) => lower.includes(c.toLowerCase().split(' ')[0])) ||
    (kind === 'income' ? pool[0] || 'Other Income' : pool[0] || 'Other Expense');

  const title = clean
    .replace(/\$?\d+(?:,\d{3})*(?:\.\d{1,2})?/g, '')
    .replace(/\b(spent|paid|bought|received|got|on|for|with|from|into|using|usd|sos)\b/gi, '')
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

export async function parseNaturalTransaction(
  input: string,
  opts: {
    currency: string;
    wallets: string[];
    incomeCategories: string[];
    expenseCategories: string[];
    today: string;
  }
): Promise<ParsedTransactionDraft> {
  const systemPrompt = `You extract a single financial transaction from user text (English, Somali, or Arabic) into strict JSON.
Today's date: ${opts.today}. Currency: ${opts.currency}.
Available wallets: ${opts.wallets.join(', ')}.
Income categories: ${opts.incomeCategories.join(', ')}.
Expense categories: ${opts.expenseCategories.join(', ')}.
Return ONLY a valid JSON object (no markdown, no explanation) with keys:
{"kind":"income"|"expense"|"transfer","title":"short title","amount":number,"category":"best matching category","accountName":"best matching wallet","date":"YYYY-MM-DD","notes":"optional short note"}`;

  try {
    const raw = await callChatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: input },
      ],
      { maxTokens: 220, temperature: 0.1 }
    );
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('Could not parse AI JSON');
    const parsed = JSON.parse(jsonMatch[0]) as Partial<ParsedTransactionDraft>;
    const amount = Number(parsed.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Invalid amount from AI');
    }
    return {
      kind:
        parsed.kind === 'income' || parsed.kind === 'expense' || parsed.kind === 'transfer'
          ? parsed.kind
          : 'expense',
      title: (parsed.title || input).trim().slice(0, 80),
      amount,
      category: (parsed.category || 'Other Expense').trim(),
      accountName: parsed.accountName || opts.wallets[0],
      date: parsed.date && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date) ? parsed.date : opts.today,
      notes: parsed.notes?.trim() || undefined,
      source: 'ai',
    };
  } catch (err) {
    const fallback = localParseTransaction(input, opts);
    if (fallback) return fallback;
    throw err;
  }
}

export async function askFinancialAssistant(
  question: string,
  financialSnapshot: string,
  history: AiChatMessage[]
): Promise<string> {
  const systemPrompt = `You are Hisaably AI, a friendly, concise personal finance assistant built into the Hisaably Cashbook app.
You can reply in English, Somali, or Arabic — match the user's language.
Keep answers concise, structured with short bullet points, and directly grounded in the user's live cashbook numbers below. Never invent transactions.

USER CASHBOOK SNAPSHOT:
${financialSnapshot}`;

  const recentHistory = history.slice(-6).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  return callChatCompletion(
    [
      { role: 'system', content: systemPrompt },
      ...recentHistory,
      { role: 'user', content: question },
    ],
    { maxTokens: 650, temperature: 0.35 }
  );
}
