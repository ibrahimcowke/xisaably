import { useState } from 'react';
import { AlertTriangle, CloudUpload, LogOut, RefreshCw, Users, X } from 'lucide-react';

interface SignOutWarningDialogProps {
  open: boolean;
  mode: 'signout' | 'switch';
  email?: string | null;
  lastSyncedAt?: string | null;
  onClose: () => void;
  onSyncAndProceed: () => Promise<void>;
  onProceedWithoutSync: () => Promise<void>;
}

export function SignOutWarningDialog({
  open,
  mode,
  email,
  lastSyncedAt,
  onClose,
  onSyncAndProceed,
  onProceedWithoutSync,
}: SignOutWarningDialogProps) {
  const [busy, setBusy] = useState<'sync' | 'direct' | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (!open) return null;

  const isSwitch = mode === 'switch';

  const handleSyncAndProceed = async () => {
    setErrMsg(null);
    setBusy('sync');
    try {
      await onSyncAndProceed();
      onClose();
    } catch (err) {
      setErrMsg(
        err instanceof Error
          ? err.message
          : 'Could not sync to cloud. Check your connection or sign out without syncing.'
      );
    } finally {
      setBusy(null);
    }
  };

  const handleDirectProceed = async () => {
    setErrMsg(null);
    setBusy('direct');
    try {
      await onProceedWithoutSync();
      onClose();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 no-print">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl overflow-hidden animate-sheet-up">
        <div className="px-4 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-[var(--warning)] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-bold text-sm text-[var(--text)]">
                {isSwitch ? 'Switch Gmail Account?' : 'Sign Out of Gmail?'}
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                {email || 'Connected Google Account'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy !== null}
            aria-label="Cancel"
            className="w-8 h-8 rounded-full flex items-center justify-center border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-[var(--text)] leading-relaxed space-y-1">
            <p className="font-semibold text-[var(--warning)]">
              Warning: Local workspace will be cleared on sign out
            </p>
            <p className="text-[var(--text-secondary)]">
              {isSwitch
                ? 'Switching to a different Gmail account clears local data on this device before loading the new account. Sync first so your recent transactions are safely backed up.'
                : 'Signing out clears local data on this device so another user can sign in cleanly. Make sure your latest transactions are synced to the cloud first.'}
            </p>
            {lastSyncedAt && (
              <p className="text-[11px] text-[var(--text-muted)] pt-0.5">
                Last synced: {new Date(lastSyncedAt).toLocaleString()}
              </p>
            )}
          </div>

          {errMsg && (
            <div className="p-2.5 rounded-xl border border-[var(--danger)]/30 bg-red-500/10 text-xs text-[var(--danger)]">
              {errMsg}
            </div>
          )}

          <div className="space-y-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleSyncAndProceed()}
              className="w-full h-10 px-4 rounded-xl bg-[var(--primary)] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs disabled:opacity-50"
            >
              {busy === 'sync' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CloudUpload className="w-3.5 h-3.5" />
              )}
              {busy === 'sync'
                ? 'Syncing...'
                : isSwitch
                  ? 'Sync & Switch Gmail'
                  : 'Sync & Sign Out'}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy !== null}
                onClick={onClose}
                className="h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void handleDirectProceed()}
                className="h-9 px-3 rounded-xl border border-[var(--danger)]/30 bg-red-500/10 text-xs font-semibold text-[var(--danger)] flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {isSwitch ? <Users className="w-3.5 h-3.5" /> : <LogOut className="w-3.5 h-3.5" />}
                {busy === 'direct'
                  ? 'Working...'
                  : isSwitch
                    ? 'Switch Anyway'
                    : 'Sign Out Anyway'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
