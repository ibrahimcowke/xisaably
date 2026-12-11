import type {
  PersonalBudget,
  PersonalDebt,
  PersonalGoal,
  PersonalTransaction,
} from '../../types/domain';

export type RecycleItemKind = 'transaction' | 'budget' | 'goal' | 'debt';

export interface RecycleBinItem {
  id: string;
  kind: RecycleItemKind;
  label: string;
  summary: string;
  deletedAt: string;
  data: PersonalTransaction | PersonalBudget | PersonalGoal | PersonalDebt;
}

const RECYCLE_BIN_KEY = 'hisaably_recycle_bin_v1';
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function readRaw(): RecycleBinItem[] {
  try {
    const raw = localStorage.getItem(RECYCLE_BIN_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - RETENTION_MS;
    return (parsed as RecycleBinItem[]).filter((item) => {
      const ts = Date.parse(item.deletedAt);
      return Number.isNaN(ts) || ts >= cutoff;
    });
  } catch {
    return [];
  }
}

function writeRaw(items: RecycleBinItem[]): void {
  try {
    localStorage.setItem(RECYCLE_BIN_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // ignore storage quota errors
  }
}

export function listRecycleBin(): RecycleBinItem[] {
  const items = readRaw();
  writeRaw(items);
  return items;
}

export function moveToRecycleBin(
  input: Omit<RecycleBinItem, 'id' | 'deletedAt'>
): RecycleBinItem {
  const entry: RecycleBinItem = {
    ...input,
    id: `bin_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    deletedAt: new Date().toISOString(),
  };
  const next = [entry, ...readRaw()];
  writeRaw(next);
  return entry;
}

export function removeFromRecycleBin(binId: string): void {
  writeRaw(readRaw().filter((item) => item.id !== binId));
}

export function clearRecycleBin(): void {
  writeRaw([]);
}
