import { describe, expect, it } from 'vitest';
import { normalizeSomaliPhone, parseWalletAlert } from '../parser';

describe('walletSync parser', () => {
  it('parses EVC Plus Somali outgoing transfer and strips balance', () => {
    const raw =
      '[-EVCPlus-] Waxaad $12.50 u dirtay 0615572231, Hadhaagaagu waa $145.00. Ref: EVC998811';
    const res = parseWalletAlert(raw, 'com.hormuud.waafi', 'EVC Plus');
    expect(res.provider).toBe('EVC_PLUS');
    expect(res.direction).toBe('OUT');
    expect(res.amount).toBe(12.5);
    expect(res.currency).toBe('USD');
    expect(res.balanceAfter).toBe(145);
    expect(res.counterpartyPhone).toBe('252615572231');
    expect(res.referenceId).toBe('EVC998811');
    expect(res.confidence).toBe('high');
  });

  it('parses JEEB incoming alert and strips balance', () => {
    const raw =
      'JEEB: You have received USD 40.00 from Ahmed Ali (0634411223). New balance: USD 210.00. TxID: JB12345';
    const res = parseWalletAlert(raw, 'com.somtel.jeeb', 'JEEB');
    expect(res.provider).toBe('JEEB');
    expect(res.direction).toBe('IN');
    expect(res.amount).toBe(40);
    expect(res.currency).toBe('USD');
    expect(res.balanceAfter).toBe(210);
    expect(res.counterpartyPhone).toBe('252634411223');
    expect(res.counterpartyName).toBe('Ahmed Ali');
    expect(res.referenceId).toBe('JB12345');
    expect(res.confidence).toBe('high');
  });

  it('parses eDahab Somali incoming transfer', () => {
    const raw =
      'eDahab: Waxaa laguu soo diray $75.00 ka 0651234567. Haraagagu waa $300.00.';
    const res = parseWalletAlert(raw, 'com.dahabshiil.edahab', 'eDahab');
    expect(res.provider).toBe('EDAHAB');
    expect(res.direction).toBe('IN');
    expect(res.amount).toBe(75);
    expect(res.balanceAfter).toBe(300);
    expect(res.counterpartyPhone).toBe('252651234567');
  });

  it('normalizes Somali phone numbers to 252...', () => {
    expect(normalizeSomaliPhone('0615572231')).toBe('252615572231');
    expect(normalizeSomaliPhone('+252 61 557 2231')).toBe('252615572231');
    expect(normalizeSomaliPhone('0771234567')).toBe('252771234567');
  });
});
