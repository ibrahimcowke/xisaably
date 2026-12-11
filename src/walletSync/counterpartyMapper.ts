import { normalizeSomaliPhone } from './parser';
import type { CounterpartyRule } from './types';

const RULES_STORAGE_KEY = 'hisaably_wallet_counterparty_rules_v1';

export function normalizeCounterpartyKey(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const phone = normalizeSomaliPhone(trimmed);
  if (phone && /\d{7,}/.test(trimmed.replace(/\D/g, ''))) {
    return phone;
  }
  return trimmed.toLowerCase().replace(/\s+/g, ' ');
}

export function listCounterpartyRules(): CounterpartyRule[] {
  try {
    const raw = localStorage.getItem(RULES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CounterpartyRule[]) : [];
  } catch {
    return [];
  }
}

function saveRules(rules: CounterpartyRule[]): void {
  try {
    localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(rules));
  } catch {
    // ignore storage quota errors
  }
}

export function resolveCounterparty(keyOrRaw: string | null | undefined): CounterpartyRule | null {
  if (!keyOrRaw) return null;
  const key = normalizeCounterpartyKey(keyOrRaw);
  if (!key) return null;
  const rules = listCounterpartyRules();
  return rules.find((r) => r.key === key) || null;
}

export function upsertCounterpartyRule(input: {
  key: string;
  displayName: string;
  category: string;
  kind?: 'income' | 'expense';
}): CounterpartyRule {
  const normalizedKey = normalizeCounterpartyKey(input.key);
  const nextRule: CounterpartyRule = {
    key: normalizedKey,
    displayName: input.displayName.trim() || normalizedKey,
    category: input.category,
    kind: input.kind,
    updatedAt: new Date().toISOString(),
  };
  const existing = listCounterpartyRules().filter((r) => r.key !== normalizedKey);
  saveRules([nextRule, ...existing]);
  return nextRule;
}

export function deleteCounterpartyRule(key: string): void {
  const normalizedKey = normalizeCounterpartyKey(key);
  saveRules(listCounterpartyRules().filter((r) => r.key !== normalizedKey));
}
