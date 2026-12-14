import { BellRing, Lock, ShieldCheck, X } from 'lucide-react';
import { Link } from 'react-router-dom';

interface NotificationDisclosureModalProps {
  open: boolean;
  onCancel: () => void;
  onAccept: () => void;
}

export function NotificationDisclosureModal({
  open,
  onCancel,
  onAccept,
}: NotificationDisclosureModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 no-print">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl overflow-hidden animate-sheet-up">
        <div className="px-4 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
              <BellRing className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-bold text-sm text-[var(--text)]">
                Notification Access Disclosure
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">Required before enabling SMS detection</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="w-8 h-8 rounded-full flex items-center justify-center border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
          <p className="text-[var(--text)] font-medium">
            Hisaably requests <strong>Notification Access</strong> solely to help you track your money faster by reading transaction alerts from these 4 sources only:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-[var(--text)]">
            <li>Salaam Bank</li>
            <li>EVC Plus (192)</li>
            <li>e-Dahab</li>
            <li>JEEB (898)</li>
          </ul>

          <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/70 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[var(--success)] shrink-0 mt-0.5" />
            <div>
              All other notifications, personal chats, and OTPs are ignored. Matched alerts stay <strong>on your device</strong> and are always shown to you for confirmation before saving to your ledger.
            </div>
          </div>

          <p className="text-[11px] text-[var(--text-muted)]">
            You can revoke access anytime in Android Settings. Read our{' '}
            <Link to="/privacy" onClick={onCancel} className="text-[var(--primary)] font-semibold hover:underline">
              Privacy Policy
            </Link>
            .
          </p>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text)]"
            >
              Not Now
            </button>
            <button
              type="button"
              onClick={onAccept}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[var(--primary)] text-white text-xs font-bold shadow-xs"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Continue to Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
