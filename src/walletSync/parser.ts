import type { ParsedWalletTx, TxDirection, WalletProvider } from './types';

function detectProvider(text: string, packageName: string): WalletProvider {
  const hay = `${packageName} ${text}`.toLowerCase();
  if (/\b(evc|evc\s*plus|hormuud|waafi|712|799)\b|\[-evcplus-\]/i.test(hay)) {
    return 'EVC_PLUS';
  }
  if (/\b(jeeb|somtel)\b/i.test(hay)) {
    return 'JEEB';
  }
  if (/\b(edahab|e-dahab|dahabshiil)\b/i.test(hay)) {
    return 'EDAHAB';
  }
  return 'UNKNOWN';
}

export function normalizeSomaliPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('252') && digits.length >= 11 && digits.length <= 13) {
    return digits;
  }
  if (digits.startsWith('00252') && digits.length >= 13) {
    return digits.slice(2);
  }
  // Local Somali format: 061..., 062..., 063..., 065..., 068..., 077...
  if (digits.startsWith('0') && digits.length === 10 && /^0(6\d|77|90)/.test(digits)) {
    return `252${digits.slice(1)}`;
  }
  // Short 9-digit local without leading 0: 615572231
  if (digits.length === 9 && /^(6\d|77|90)/.test(digits)) {
    return `252${digits}`;
  }
  if (digits.length >= 7 && digits.length <= 15) {
    return digits;
  }
  return null;
}

function extractBalanceAndStrip(normalized: string): {
  balanceAfter: number | null;
  cleanedText: string;
} {
  const balancePattern =
    /(?:new\s*balance|avail(?:able)?\s*balance|balance|bal|hadhaag(?:a|agu|aagu)?|haraag(?:a|agu|aagu)?|baaqiga)\s*(?:waa|:|=|is)?\s*(?:USD|SOS|SLSH|\$)?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)\s*(?:USD|SOS|SLSH|\$)?/gi;

  let balanceAfter: number | null = null;
  const cleanedText = normalized.replace(balancePattern, (_match, numStr: string) => {
    const val = Number(numStr.replace(/,/g, ''));
    if (Number.isFinite(val) && balanceAfter === null) {
      balanceAfter = val;
    }
    return ' ';
  });

  return { balanceAfter, cleanedText: cleanedText.replace(/\s+/g, ' ').trim() };
}

function detectDirection(text: string): TxDirection {
  const lower = text.toLowerCase();

  // Somali & English IN phrases (check before generic OUT words)
  if (
    /\b(laguu\s+soo\s+diray|waxaa\s+laguu\s+soo\s+diray|waa\s+laguu\s+soo\s+diray|laguugu\s+soo\s+shubay|ka\s+heshay|heshay|received|credited|deposited|incoming|you\s+got)\b/i.test(
      lower
    )
  ) {
    return 'IN';
  }

  // Somali & English OUT phrases
  if (
    /\b(u\s+dirtay|waxaad\s+u\s+dirtay|waa\s+la\s+diray|ka\s+bixisay|waxaad\s+siisay|lacag\s+bixin|sent|paid|transferred|transfer\s+to|withdrawn|bought|purchased|debited|payment\s+to)\b/i.test(
      lower
    )
  ) {
    return 'OUT';
  }

  // Preposition fallback
  if (/\bfrom\b|\bka\s+(?:timid|\d)/i.test(lower)) {
    return 'IN';
  }
  if (/\bto\b|\bku\s+(?:dirtay|shubay)/i.test(lower)) {
    return 'OUT';
  }

  return 'UNKNOWN';
}

function extractAmountAndCurrency(cleanedText: string): {
  amount: number | null;
  currency: string;
} {
  // Match $25.50, USD 25.50, 25.50 USD, 25,000 SOS, SLSH 15000, 25$
  const patterns: Array<{ regex: RegExp; amtIdx: number; curIdx?: number; fixedCur?: string }> = [
    { regex: /\$\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)/i, amtIdx: 1, fixedCur: 'USD' },
    { regex: /([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)\s*\$/i, amtIdx: 1, fixedCur: 'USD' },
    {
      regex: /\b(USD|SOS|SLSH|KES|ETB|EUR|GBP)\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)\b/i,
      amtIdx: 2,
      curIdx: 1,
    },
    {
      regex: /\b([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)\s*(USD|SOS|SLSH|KES|ETB|EUR|GBP)\b/i,
      amtIdx: 1,
      curIdx: 2,
    },
  ];

  for (const p of patterns) {
    const m = cleanedText.match(p.regex);
    if (m) {
      const val = Number(m[p.amtIdx].replace(/,/g, ''));
      if (Number.isFinite(val) && val > 0) {
        const cur = p.fixedCur || (p.curIdx ? m[p.curIdx].toUpperCase() : 'USD');
        return { amount: val, currency: cur };
      }
    }
  }

  return { amount: null, currency: 'USD' };
}

function extractReferenceId(text: string): string | null {
  const m = text.match(
    /\b(?:ref(?:erence)?|tx(?:n)?\s*id|id|tix(?:raac)?|trxn)\s*(?:no|#|:|=)?\s*([A-Z0-9-]{5,24})\b/i
  );
  return m ? m[1].trim() : null;
}

function extractCounterparty(cleanedText: string): {
  phone: string | null;
  name: string | null;
} {
  // Look for phone numbers (Somali or international)
  const phoneMatch = cleanedText.match(
    /(?:\+?252|00252|0)(?:\s|-)?(?:6\d|77|90)(?:\s|-)?\d{3}(?:\s|-)?\d{4}\b|\b(?:6\d|77|90)\d{7}\b/
  );
  const phone = phoneMatch ? normalizeSomaliPhone(phoneMatch[0]) : null;

  // Look for named counterparty after "to", "from", "u dirtay", "ka"
  const nameMatch = cleanedText.match(
    /\b(?:to|from|u\s+dirtay|ka|merchant)\s+([A-Za-z][A-Za-z0-9\s.'-]{1,32}?)(?=\s*(?:\(|,|\.|\b(?:on|at|ref|id|tix|hadhaaga|balance|usd|sos|\d{5,})\b|$))/i
  );
  let name: string | null = nameMatch ? nameMatch[1].trim() : null;
  if (name && /^(you|me|account|wallet|evc|jeeb|edahab)$/i.test(name)) {
    name = null;
  }

  return { phone, name };
}

export function parseWalletAlert(
  rawText: string,
  packageName = '',
  title = '',
  timestamp = Date.now()
): ParsedWalletTx {
  const combined = [title, rawText].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  const provider = detectProvider(combined, packageName);
  const { balanceAfter, cleanedText } = extractBalanceAndStrip(combined);
  const direction = detectDirection(cleanedText);
  const { amount, currency } = extractAmountAndCurrency(cleanedText);
  const referenceId = extractReferenceId(combined);
  const { phone: counterpartyPhone, name: counterpartyName } = extractCounterparty(cleanedText);

  let confidence: ParsedWalletTx['confidence'] = 'low';
  if (
    provider !== 'UNKNOWN' &&
    direction !== 'UNKNOWN' &&
    amount !== null &&
    amount > 0 &&
    (counterpartyPhone !== null || counterpartyName !== null || referenceId !== null)
  ) {
    confidence = 'high';
  } else if (amount !== null && amount > 0 && direction !== 'UNKNOWN') {
    confidence = 'medium';
  }

  return {
    provider,
    direction,
    amount,
    currency,
    counterpartyPhone,
    counterpartyName,
    referenceId,
    balanceAfter,
    confidence,
    rawText: rawText || combined,
    title,
    packageName,
    timestamp,
  };
}
