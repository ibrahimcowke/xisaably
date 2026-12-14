import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { BellRing, CheckCircle2, ExternalLink, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import { deleteCounterpartyRule, listCounterpartyRules } from './counterpartyMapper';
import { NotificationDisclosureModal } from './NotificationDisclosureModal';
import type { CounterpartyRule } from './types';
import {
  checkWalletNotificationPermission,
  checkWalletPopupPermission,
  openWalletNotificationSettings,
  requestWalletPopupPermission,
} from './useWalletListener';

export function WalletSyncSettingsCard() {
  const isNative = Capacitor.isNativePlatform();
  const [granted, setGranted] = useState(false);
  const [popupsGranted, setPopupsGranted] = useState(false);
  const [checking, setChecking] = useState(false);
  const [disclosureOpen, setDisclosureOpen] = useState(false);
  const [rules, setRules] = useState<CounterpartyRule[]>(() => listCounterpartyRules());

  const refreshStatus = useCallback(async () => {
    setChecking(true);
    try {
      const ok = await checkWalletNotificationPermission();
      setGranted(ok);
      setPopupsGranted(await checkWalletPopupPermission());
      setRules(listCounterpartyRules());
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
    const onFocus = () => void refreshStatus();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshStatus]);

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-xs space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display font-bold text-sm text-[var(--text)]">
                Auto Wallet Sync (Salaam Bank, EVC Plus, e-Dahab &amp; JEEB)
              </h3>
              {isNative ? (
                granted ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-3 h-3" />
                    Notification Access Active
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    <ShieldAlert className="w-3 h-3" />
                    Permission Needed
                  </span>
                )
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text-muted)]">
                  Android App Feature
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
              Only detects incoming &amp; outgoing transaction SMS from <strong>Salaam Bank</strong>, <strong>EVC Plus (192)</strong>, <strong>e-Dahab</strong>, and <strong>JEEB (898)</strong>. Other SMS &amp; promos are ignored.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isNative && (
            <>
              <button
                type="button"
                onClick={() => void refreshStatus()}
                disabled={checking}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text)]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                Check
              </button>
              <button
                type="button"
                onClick={async () => {
                  await requestWalletPopupPermission();
                  if (!granted) {
                    setDisclosureOpen(true);
                  } else {
                    await openWalletNotificationSettings();
                  }
                }}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--primary)] text-white text-xs font-semibold shadow-xs"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {granted ? 'Notification Settings' : 'Enable Notification Access'}
              </button>
            </>
          )}
        </div>
      </div>

      {isNative && granted && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60">
          <div className="text-xs text-[var(--text-secondary)]">
            <strong className="text-[var(--text)]">Pop-up tag prompts:</strong>{' '}
            {popupsGranted
              ? 'On — every send/receipt pops up instantly, even when Hisaably is closed.'
              : 'Off — allow notifications so each transaction pops up for tagging.'}
          </div>
          {!popupsGranted && (
            <button
              type="button"
              onClick={async () => {
                setPopupsGranted(await requestWalletPopupPermission());
                window.setTimeout(() => void refreshStatus(), 1500);
              }}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--primary)] text-white text-xs font-semibold shadow-xs"
            >
              <BellRing className="w-3.5 h-3.5" />
              Allow Pop-ups
            </button>
          )}
        </div>
      )}

      {rules.length > 0 && (
        <div className="pt-2 border-t border-[var(--border)]/70">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Saved Auto-Tag Rules ({rules.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {rules.map((r) => (
              <span
                key={r.key}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-[11px] text-[var(--text)]"
              >
                <span className="font-semibold">{r.displayName}</span>
                <span className="text-[var(--text-muted)]">· {r.category}</span>
                <button
                  type="button"
                  title="Remove auto-tag rule"
                  onClick={() => {
                    deleteCounterpartyRule(r.key);
                    setRules(listCounterpartyRules());
                  }}
                  className="text-[var(--text-muted)] hover:text-[var(--danger)]"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      <NotificationDisclosureModal
        open={disclosureOpen}
        onCancel={() => setDisclosureOpen(false)}
        onAccept={async () => {
          setDisclosureOpen(false);
          await openWalletNotificationSettings();
        }}
      />
    </div>
  );
}
