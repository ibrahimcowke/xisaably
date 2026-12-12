import { describe, expect, it } from 'vitest';
import { normalizeSomaliPhone, parseWalletAlert } from '../parser';

describe('walletSync 4-SMS parser', () => {
  it('1. parses Salaam Bank deposit (IN) and debit (OUT)', () => {
    const incoming = parseWalletAlert(
      '250 USD, ayaa la dhigay koonto 123456',
      'com.google.android.apps.messaging',
      'SALAAM BANK'
    );
    expect(incoming.provider).toBe('SALAAM_BANK');
    expect(incoming.direction).toBe('IN');
    expect(incoming.amount).toBe(250);
    expect(incoming.currency).toBe('USD');

    const outgoing = parseWalletAlert(
      '50 USD, ayaa laga jaray koonto 123456',
      'com.google.android.apps.messaging',
      'Salaam Bank'
    );
    expect(outgoing.provider).toBe('SALAAM_BANK');
    expect(outgoing.direction).toBe('OUT');
    expect(outgoing.amount).toBe(50);
  });

  it('2. parses EVC Plus (192) incoming (including leading-dot $.004) and outgoing', () => {
    const incoming = parseWalletAlert(
      '[-EVCPLUS-] Waxaad $.004 ka heshay 0615572231',
      'com.google.android.apps.messaging',
      '192'
    );
    expect(incoming.provider).toBe('EVC_PLUS');
    expect(incoming.direction).toBe('IN');
    expect(incoming.amount).toBe(0.004);
    expect(incoming.currency).toBe('USD');
    expect(incoming.counterpartyPhone).toBe('252615572231');

    const outgoing = parseWalletAlert(
      '[-EVCPLUS-] Waxaad $12.50 u dirtay 0615572231, Hadhaagaagu waa $145.00. Ref: EVC998811',
      'com.google.android.apps.messaging',
      '192'
    );
    expect(outgoing.provider).toBe('EVC_PLUS');
    expect(outgoing.direction).toBe('OUT');
    expect(outgoing.amount).toBe(12.5);
    expect(outgoing.balanceAfter).toBe(145);
    expect(outgoing.referenceId).toBe('EVC998811');

    const incomingCompact = parseWalletAlert(
      '[-EVCPLUS-] Waxaad $2.5 kaheshey 252615572231',
      'com.google.android.apps.messaging',
      '192'
    );
    expect(incomingCompact.provider).toBe('EVC_PLUS');
    expect(incomingCompact.direction).toBe('IN');
    expect(incomingCompact.amount).toBe(2.5);
    expect(incomingCompact.counterpartyPhone).toBe('252615572231');

    const outgoingTransfer = parseWalletAlert(
      '[-EVCPLUS-] Waxaad $3.00 u wareejisay 0615572231',
      'com.google.android.apps.messaging',
      '192'
    );
    expect(outgoingTransfer.provider).toBe('EVC_PLUS');
    expect(outgoingTransfer.direction).toBe('OUT');
    expect(outgoingTransfer.amount).toBe(3);

    const outgoingMerchant = parseWalletAlert(
      '[-EVCPLUS-] Waxaad $1.25 ku shubtay 0615572231',
      'com.google.android.apps.messaging',
      '192'
    );
    expect(outgoingMerchant.provider).toBe('EVC_PLUS');
    expect(outgoingMerchant.direction).toBe('OUT');
    expect(outgoingMerchant.amount).toBe(1.25);
  });

  it('3. parses e-Dahab bare decimal outgoing (including "sento" typo) and incoming', () => {
    const outgoing = parseWalletAlert(
      '0.18 you have sento Abdullahi Hashi Warsame 624182024',
      'com.google.android.apps.messaging',
      'e-Dahab'
    );
    expect(outgoing.provider).toBe('EDAHAB');
    expect(outgoing.direction).toBe('OUT');
    expect(outgoing.amount).toBe(0.18);
    expect(outgoing.counterpartyName).toBe('Abdullahi Hashi Warsame');
    expect(outgoing.counterpartyPhone).toBe('252624182024');

    const incoming = parseWalletAlert(
      'e-Dahab $10.00 you have received from Fatima Ali 651234567',
      'com.google.android.apps.messaging',
      'e-Dahab'
    );
    expect(incoming.provider).toBe('EDAHAB');
    expect(incoming.direction).toBe('IN');
    expect(incoming.amount).toBe(10);
    expect(incoming.counterpartyPhone).toBe('252651234567');
  });

  it('4. parses JEEB (898) incoming ("ayaad ka heshay") and outgoing', () => {
    const incoming = parseWalletAlert(
      '[-JEEB-] $0.5 ayaad ka heshay IBRAHIM AHMED HASSAN',
      'com.google.android.apps.messaging',
      '898'
    );
    expect(incoming.provider).toBe('JEEB');
    expect(incoming.direction).toBe('IN');
    expect(incoming.amount).toBe(0.5);
    expect(incoming.counterpartyName).toBe('IBRAHIM AHMED HASSAN');

    const outgoing = parseWalletAlert(
      '[-JEEB-] $15 ayaad u dirtay 0634411223',
      'com.google.android.apps.messaging',
      '898'
    );
    expect(outgoing.provider).toBe('JEEB');
    expect(outgoing.direction).toBe('OUT');
    expect(outgoing.amount).toBe(15);
    expect(outgoing.counterpartyPhone).toBe('252634411223');
  });

  it('5. ignores unrelated SMS / OTP / promos', () => {
    const otp = parseWalletAlert('Your verification code is 482910', 'com.google.android.apps.messaging', 'Google');
    expect(otp.provider).toBe('UNKNOWN');
    expect(otp.confidence).toBe('low');
  });

  it('normalizes Somali phone numbers to 252...', () => {
    expect(normalizeSomaliPhone('0615572231')).toBe('252615572231');
    expect(normalizeSomaliPhone('+252 61 557 2231')).toBe('252615572231');
    expect(normalizeSomaliPhone('624182024')).toBe('252624182024');
  });
});
