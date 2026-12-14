import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { BellRing, ShieldCheck, X } from 'lucide-react';
import { NotificationDisclosureModal } from '../../walletSync/NotificationDisclosureModal';
import {
  checkWalletNotificationPermission,
  checkWalletPopupPermission,
  openWalletNotificationSettings,
  requestWalletPopupPermission,
} from '../../walletSync/useWalletListener';

const DISMISS_SESSION_KEY = 'hisaably_notif_prompt_dismissed_v1';

export function NotificationPermissionPrompt() {
  const isNative = Capacitor.isNativePlatform();
  const [visible, setVisible] = useState(false);
  const [needsPopup, setNeedsPopup] = useState(false);
  const [needsListener, setNeedsListener] = useState(false);
  const [disclosureOpen, setDisclosureOpen] = useState(false);

  const checkStatus = useCallback(async () => {
    try {
      if (sessionStorage.getItem(DISMISS_SESSION_KEY) === '1') {
        setVisible(false);
        return;
      }
    } catch {
      // ignore sessionStorage errors
    }

    if (isNative) {
      const [listenerOk, popupOk] = await Promise.all([
        checkWalletNotificationPermission(),
        checkWalletPopupPermission(),
      ]);
      setNeedsListener(!listenerOk);
      setNeedsPopup(!popupOk);
      setVisible(!listenerOk || !popupOk);
      return;
    }

    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      setNeedsPopup(true);
      setNeedsListener(false);
      setVisible(true);
    } else {
      setVisible(false);
    }
  }, [isNative]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void checkStatus();
    }, 1200);
    const onFocus = () => void checkStatus();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [checkStatus]);

  const handleLater = () => {
    try {
      sessionStorage.setItem(DISMISS_SESSION_KEY, '1');
    } catch {
      // ignore
    }
    setVisible(false);
  };

  const handleAllow = async () => {
    if (isNative) {
      if (needsPopup) {
        const granted = await requestWalletPopupPermission();
        if (granted && !needsListener) {
          setVisible(false);
          return;
        }
      }
      if (needsListener) {
        setDisclosureOpen(true);
        return;
      }
      window.setTimeout(() => void checkStatus(), 800);
      return;
    }

    if (typeof Notification !== 'undefined') {
      await Notification.requestPermission().catch(() => 'denied');
      setVisible(false);
    }
  };

  if (!visible) return null;

  const description = isNative
    ? needsListener && needsPopup
      ? 'Allow notifications so Hisaably can alert you on the status bar for daily reminders and Salaam Bank, EVC Plus, e-Dahab & JEEB transactions.'
      : needsListener
        ? 'Enable Notification Access to detect Salaam Bank, EVC Plus (192), e-Dahab & JEEB (898) transaction SMS.'
        : 'Allow pop-up notifications so reminders and wallet alerts appear on your status bar.'
    : 'Allow notifications to receive daily transaction check-in reminders.';

  const ctaLabel = isNative
    ? needsPopup && !needsListener
      ? 'Allow Pop-ups'
      : needsListener
        ? 'Allow Notifications'
        : 'Enable'
    : 'Allow Notifications';

  return (
    <div className="fixed top-16 left-3 right-3 sm:top-auto sm:left-auto sm:right-5 sm:bottom-5 sm:max-w-sm z-40 rounded-2xl border border-[var(--primary)]/30 bg-[var(--surface)] shadow-xl p-3.5 animate-fade-slide no-print">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
          <BellRing className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display font-bold text-xs sm:text-sm text-[var(--text)]">
              Turn on Notifications
            </h3>
            <button
              type="button"
              onClick={handleLater}
              aria-label="Remind me later"
              className="text-[var(--text-muted)] hover:text-[var(--text)] -mt-0.5 -mr-0.5 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed mt-0.5">
            {description}
          </p>
          <div className="flex items-center gap-2 mt-2.5">
            <button
              type="button"
              onClick={() => void handleAllow()}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--primary)] text-white text-xs font-semibold shadow-xs hover:opacity-95"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {ctaLabel}
            </button>
            <button
              type="button"
              onClick={handleLater}
              className="h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text)]"
            >
              Later
            </button>
          </div>
        </div>
      </div>
      <NotificationDisclosureModal
        open={disclosureOpen}
        onCancel={() => setDisclosureOpen(false)}
        onAccept={async () => {
          setDisclosureOpen(false);
          await openWalletNotificationSettings();
          window.setTimeout(() => void checkStatus(), 800);
        }}
      />
    </div>
  );
}
