import type { ParsedWalletTx, TxDirection, WalletProvider } from './types';

function detectProvider(text: string, packageName: string): WalletProvider {
  const hay = `${packageName} ${text}`.toLowerCase();

  // 1. e-Dahab
  if (/e-?dahab/i.test(hay)) {
    return 'EDAHAB';
  }
  // 2. JEEB (sender 898 or [-JEEB-])
  if (/\[-\s*jeeb\s*-\]|\bjeeb\b|\b898\b/i.test(hay)) {
    return 'JEEB';
  }
  // 3. EVC Plus (sender 192 or [-EVCPLUS-] / [EVCPLUS] / EVC-PLUS / typo VECPLUS / EVE PLUS)
  if (/\[?-?\s*(?:evc|vec|eve)[-\s]*plus\s*-?\]?|\bevcplus\b|\b192\b/i.test(hay)) {
    return 'EVC_PLUS';
  }
  // 4. Salaam Bank (Salaam / koonto)
  if (/\bsalaam\b|\bkoonto\b/i.test(hay)) {
    return 'SALAAM_BANK';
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
  // Handle occasional extra zero typos like 06105772231 (11 digits starting with 061/077)
  if (digits.startsWith('0') && (digits.length === 10 || digits.length === 11) && /^0(6\d|77|90)/.test(digits)) {
    return `252${digits.slice(1)}`;
  }
  // Short 9-digit local without leading 0: 615572231 or 624182024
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
    /(?:new\s*balance|avail(?:able)?\s*balance|balance|bal|hadhaag(?:a|agu|aagu)?|haraag(?:a|agu|aagu)?|baaqiga)\s*(?:waa|:|=|is)?\s*(?:USD|SOS|SLSH|\$)?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,4})?|\.[0-9]{1,4})\s*(?:USD|SOS|SLSH|\$)?/gi;

  let balanceAfter: number | null = null;
  const cleanedText = normalized.replace(balancePattern, (match, numStr: string) => {
    if (!numStr || !/\d/.test(numStr)) return match;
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

  // Check explicit OUT phrases first so e.g. "sent to Ahmed (received)" is never misclassified as IN
  if (
    /\b(ayaa\s+laga\s*jaray|laga\s*jaray|lagaa\s*jaray|ayaa\s+laga\s*saaray|laga\s*saaray|laga\s*qaaday|ka\s*baxday|la\s*diray|la\s*wareejiyay|ayaad\s*u\s*dirtay|u\s*dirtay|udirtay|dirtay|waxaad\s+u\s*dirtay|waxaad\s+u\s*wareejisay|u\s*wareejisay|uwareejisay|wareejisay|ku\s*shubtay|kushubtay|ku\s*iibsatay|iibsatay|ku\s*bixisay|bixisay|ka\s*bixisay|waxaad\s+siisay|siisay|lacag\s+bixin|you\s+have\s+sent|you\s+sent|sent\s*to|sento|sent|paid\s+to|paid|transferred\s+to|transferred|withdrawn|bought|purchased|debited|payment\s+to)\b/i.test(
      lower
    )
  ) {
    return 'OUT';
  }

  // Somali & English IN phrases (handles optional spaces & heshay/heshey)
  if (
    /\b(ayaa\s+la\s*dhigay|la\s*dhigay|laguu\s*soo?\s*diray|lagaa\s*soo?\s*diray|waxaa\s+laguu\s*soo?\s*diray|waa\s+laguu\s*soo?\s*diray|laguugu\s*soo?\s*shubay|ayaad\s*ka\s*hesh[ae]y|ka\s*hesh[ae]y|hesh[ae]y|ku\s+dhacay|you\s+have\s+received|you\s+received|received|credited|deposited|incoming|you\s+got)\b/i.test(
      lower
    )
  ) {
    return 'IN';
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

function parseNumberStr(raw: string): number | null {
  const clean = raw.replace(/,/g, '').trim();
  if (!clean || !/\d/.test(clean)) return null;
  const val = Number(clean.startsWith('.') ? `0${clean}` : clean);
  return Number.isFinite(val) && val > 0 ? val : null;
}

function extractAmountAndCurrency(cleanedText: string): {
  amount: number | null;
  currency: string;
} {
  // Supports $0.5, $.004, $12.50, 250 USD, USD 250, 25,000 SOS, and bare e-Dahab decimals like "0.18 you have sent"
  const numToken = '([0-9]+(?:,[0-9]{3})*(?:\\.[0-9]{1,4})?|\\.[0-9]{1,4})';
  const patterns: Array<{ regex: RegExp; amtIdx: number; curIdx?: number; fixedCur?: string }> = [
    { regex: new RegExp(`\\$\\s*${numToken}`, 'i'), amtIdx: 1, fixedCur: 'USD' },
    { regex: new RegExp(`${numToken}\\s*\\$`, 'i'), amtIdx: 1, fixedCur: 'USD' },
    {
      regex: new RegExp(`\\b(USD|SOS|SLSH|KES|ETB|EUR|GBP)\\s*${numToken}\\b`, 'i'),
      amtIdx: 2,
      curIdx: 1,
    },
    {
      regex: new RegExp(`\\b${numToken}\\s*(USD|SOS|SLSH|KES|ETB|EUR|GBP)\\b`, 'i'),
      amtIdx: 1,
      curIdx: 2,
    },
    // Bare decimal or integer amount right before "you have sent/received", "ayaad", "waxaad", "ayaa"
    // (e.g. e-Dahab "0.18 you have sent to ..." or Salaam "250 ayaa laga jaray ...")
    {
      regex: /\b([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,4})?)\s+(?:you\s+have\s+|you\s+sent|you\s+received|ayaad\s+|waxaad\s+|ayaa\s+)/i,
      amtIdx: 1,
      fixedCur: 'USD',
    },
  ];

  for (const p of patterns) {
    const m = cleanedText.match(p.regex);
    if (m) {
      const val = parseNumberStr(m[p.amtIdx]);
      if (val !== null) {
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
  // Look for Somali phone numbers (including 9-digit local like 624182024 or 10-11 digit 061...)
  const phoneMatch = cleanedText.match(
    /(?:\+?252|00252|0)(?:\s|-)?(?:6\d|77|90)(?:\s|-)?\d{3}(?:\s|-)?\d{4,5}\b|\b(?:6\d|77|90)\d{7}\b/
  );
  const phone = phoneMatch ? normalizeSomaliPhone(phoneMatch[0]) : null;

  // Look for named counterparty after English/Somali direction phrases
  const nameMatch = cleanedText.match(
    /\b(?:sent\s*to|sento|paid\s+to|transferred\s+to|received\s+from|ayaad\s*ka\s*hesh[ae]y|ka\s*hesh[ae]y|ayaad\s*u\s*dirtay|u\s*dirtay|udirtay|u\s*wareejisay|wareejisay|ku\s*shubtay|to|from|ka|merchant)\s+([A-Za-z][A-Za-z0-9\s.'-]{1,40}?)(?=\s*(?:\(|,|\.|\b(?:on|at|ref|id|tix|hadhaaga|haraag|balance|usd|sos|\d{6,})\b|$))/i
  );
  let name: string | null = nameMatch ? nameMatch[1].trim() : null;
  if (name && /^(you|me|account|wallet|koonto|evc|vec|jeeb|edahab|e-dahab|salaam)$/i.test(name)) {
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
  } else if (provider !== 'UNKNOWN' && amount !== null && amount > 0 && direction !== 'UNKNOWN') {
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
