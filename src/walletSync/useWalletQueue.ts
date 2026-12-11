import { useCallback, useState } from 'react';
import type { ParsedWalletTx, UntaggedAlertItem } from './types';

const QUEUE_STORAGE_KEY = 'hisaably_wallet_untagged_queue_v1';
const SEEN_STORAGE_KEY = 'hisaably_wallet_seen_fingerprints_v1';
const DEDUPE_WINDOW_MS = 5 * 60 * 1000;
const MAX_SEEN_ENTRIES = 100;

interface SeenEntry {
  fp: string;
  ts: number;
}

export function buildAlertFingerprint(parsed: ParsedWalletTx): string {
  if (parsed.referenceId) {
    return `ref:${parsed.provider}:${parsed.referenceId.toUpperCase()}`;
  }
  // Include the notification post time so repeated identical sends (same amount
  // to the same number) are each captured as separate transactions.
  const snippet = parsed.rawText.replace(/\s+/g, ' ').trim().slice(0, 64).toLowerCase();
  return `fp:${parsed.provider}:${parsed.direction}:${parsed.amount ?? 'na'}:${parsed.timestamp}:${snippet}`;
}

function readSeen(): SeenEntry[] {
  try {
    const raw = localStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SeenEntry[]) : [];
  } catch {
    return [];
  }
}

function writeSeen(entries: SeenEntry[]): void {
  try {
    localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(entries.slice(-MAX_SEEN_ENTRIES)));
  } catch {
    // ignore storage errors
  }
}

function readQueue(): UntaggedAlertItem[] {
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UntaggedAlertItem[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(items: UntaggedAlertItem[]): void {
  try {
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export function useWalletQueue() {
  const [queue, setQueue] = useState<UntaggedAlertItem[]>(() => readQueue());

  const isDuplicate = useCallback((parsed: ParsedWalletTx): boolean => {
    const fp = buildAlertFingerprint(parsed);
    const now = Date.now();
    const seen = readSeen();

    if (fp.startsWith('ref:')) {
      return seen.some((s) => s.fp === fp);
    }
    return seen.some((s) => s.fp === fp && now - s.ts < DEDUPE_WINDOW_MS);
  }, []);

  const markSeen = useCallback((parsed: ParsedWalletTx): string => {
    const fp = buildAlertFingerprint(parsed);
    const now = Date.now();
    const next = [...readSeen().filter((s) => now - s.ts < 24 * 60 * 60 * 1000 || s.fp.startsWith('ref:')), { fp, ts: now }];
    writeSeen(next);
    return fp;
  }, []);

  const enqueueAlert = useCallback(
    (parsed: ParsedWalletTx): UntaggedAlertItem | null => {
      if (isDuplicate(parsed)) {
        return null;
      }
      const fp = markSeen(parsed);
      const item: UntaggedAlertItem = {
        id: `wal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        fingerprint: fp,
        parsed,
        receivedAt: new Date().toISOString(),
      };
      setQueue((prev) => {
        const next = [item, ...prev].slice(0, 40);
        writeQueue(next);
        return next;
      });
      return item;
    },
    [isDuplicate, markSeen]
  );

  const dismissAlert = useCallback((id: string) => {
    setQueue((prev) => {
      const next = prev.filter((item) => item.id !== id);
      writeQueue(next);
      return next;
    });
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
    writeQueue([]);
  }, []);

  return {
    queue,
    isDuplicate,
    markSeen,
    enqueueAlert,
    dismissAlert,
    clearQueue,
  };
}
