import React, { useEffect, useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { hashPasswordSimple } from '../../services/database/seed';
import { BrandLogo } from '../ui/BrandLogo';

const PIN_HASH_KEY = 'hisaably_app_pin_hash';
const PIN_SESSION_KEY = 'hisaably_pin_unlocked';

export function hasAppPin(): boolean {
  try {
    return Boolean(localStorage.getItem(PIN_HASH_KEY));
  } catch {
    return false;
  }
}

export function setAppPin(pin: string): void {
  const clean = pin.replace(/\D/g, '').slice(0, 4);
  if (clean.length !== 4) return;
  try {
    localStorage.setItem(PIN_HASH_KEY, hashPasswordSimple(`hisaably_pin:${clean}`));
    sessionStorage.setItem(PIN_SESSION_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export function clearAppPin(): void {
  try {
    localStorage.removeItem(PIN_HASH_KEY);
    sessionStorage.removeItem(PIN_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

export function lockAppNow(): void {
  try {
    sessionStorage.removeItem(PIN_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
  window.location.reload();
}

export function AppLockGate({ children }: { children: React.ReactNode }) {
  const [locked, setLocked] = useState(() => {
    try {
      const savedHash = localStorage.getItem(PIN_HASH_KEY);
      if (!savedHash) return false;
      return sessionStorage.getItem(PIN_SESSION_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [entry, setEntry] = useState('');
  const [error, setError] = useState<string | null>(null);

  const trySubmit = (next: string) => {
    if (next.length < 4) return;
    const savedHash = localStorage.getItem(PIN_HASH_KEY);
    const enteredHash = hashPasswordSimple(`hisaably_pin:${next}`);
    if (savedHash && enteredHash === savedHash) {
      try {
        sessionStorage.setItem(PIN_SESSION_KEY, '1');
      } catch {
        // ignore storage errors
      }
      setError(null);
      setEntry('');
      setLocked(false);
    } else {
      setError('Incorrect PIN. Try again.');
      setEntry('');
    }
  };

  const pushDigit = (digit: string) => {
    setError(null);
    setEntry((prev) => {
      if (prev.length >= 4) return prev;
      const next = prev + digit;
      if (next.length === 4) {
        window.setTimeout(() => trySubmit(next), 90);
      }
      return next;
    });
  };

  const popDigit = () => {
    setError(null);
    setEntry((prev) => prev.slice(0, -1));
  };

  useEffect(() => {
    if (!locked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        pushDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        popDigit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [locked]);

  if (!locked) return <>{children}</>;

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-xs rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm text-center space-y-5">
        <div className="flex flex-col items-center gap-2">
          <BrandLogo className="w-12 h-12" />
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
            <Lock className="w-3.5 h-3.5" />
            Hisaably Locked
          </div>
          <p className="text-xs text-[var(--text-secondary)]">Enter your 4-digit PIN to continue</p>
        </div>

        <div className="flex items-center justify-center gap-3 py-1">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`w-3.5 h-3.5 rounded-full border transition-all ${
                idx < entry.length
                  ? 'bg-[var(--primary)] border-[var(--primary)] scale-110'
                  : 'border-[var(--border-strong)] bg-transparent'
              }`}
            />
          ))}
        </div>

        {error && <p className="text-xs font-medium text-[var(--danger)]">{error}</p>}

        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => pushDigit(d)}
              className="h-12 rounded-[8px] border border-[var(--border)] bg-[var(--surface-elevated)] text-lg font-bold font-mono-num text-[var(--text)] active:scale-95 transition-transform"
            >
              {d}
            </button>
          ))}
          <div />
          <button
            type="button"
            onClick={() => pushDigit('0')}
            className="h-12 rounded-[8px] border border-[var(--border)] bg-[var(--surface-elevated)] text-lg font-bold font-mono-num text-[var(--text)] active:scale-95 transition-transform"
          >
            0
          </button>
          <button
            type="button"
            onClick={popDigit}
            aria-label="Backspace"
            className="h-12 rounded-[8px] border border-[var(--border)] bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--text-secondary)] active:scale-95 transition-transform"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
