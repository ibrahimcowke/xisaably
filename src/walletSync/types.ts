export type WalletProvider = 'SALAAM_BANK' | 'EVC_PLUS' | 'JEEB' | 'EDAHAB' | 'UNKNOWN';

export type TxDirection = 'IN' | 'OUT' | 'UNKNOWN';

export interface RawWalletAlert {
  packageName: string;
  title: string;
  text: string;
  timestamp: number;
}

export interface ParsedWalletTx {
  provider: WalletProvider;
  direction: TxDirection;
  amount: number | null;
  currency: string;
  counterpartyPhone: string | null;
  counterpartyName: string | null;
  referenceId: string | null;
  balanceAfter: number | null;
  confidence: 'high' | 'medium' | 'low';
  rawText: string;
  title: string;
  packageName: string;
  timestamp: number;
}

export interface CounterpartyRule {
  key: string;
  displayName: string;
  category: string;
  kind?: 'income' | 'expense';
  updatedAt: string;
}

export interface UntaggedAlertItem {
  id: string;
  fingerprint: string;
  parsed: ParsedWalletTx;
  receivedAt: string;
}
