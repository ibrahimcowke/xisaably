import { Capacitor } from '@capacitor/core';
import {
  requestWalletPopupPermission,
  scheduleNativeDailyReminder,
  sendNativeStatusBarNotification,
  sendNativeTestReminder,
} from '../../walletSync/useWalletListener';

export interface DailyReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
  dismissedDate?: string;
}

const STORAGE_KEY = 'hisaably_daily_reminder_v1';

const REMINDER_PROMPTS = [
  {
    title: '☕ Shaah, lunch, or a bajaj ride today?',
    body: "Don't let tiny spends sneak away! Tap to log today's Cash Out in 5 seconds.",
    badge: 'Daily Check-In',
  },
  {
    title: '💸 Did money move today?',
    body: 'EVC Plus, JEEB, e-Dahab, Salaam Bank, or Cash — keep your cashbook 100% honest!',
    badge: 'Wallet Pulse',
  },
  {
    title: '🔥 Keep your money streak alive!',
    body: 'One quick entry today keeps your monthly Income & Expense report crystal clear.',
    badge: 'Smart Habit',
  },
  {
    title: '🎉 Got paid or received a transfer?',
    body: 'Awesome! Drop it into Cash In and watch your Net Worth & savings rate climb.',
    badge: 'Income Boost',
  },
  {
    title: '🧠 Future You says thank you!',
    body: '10 seconds right now saves 10 minutes of guessing where your cash went this week.',
    badge: 'Quick Tip',
  },
  {
    title: "🕵️‍♂️ Where did today's dollars go?",
    body: 'Snacks, airtime, groceries, or coffee — catch the small leaks before they add up.',
    badge: 'Spend Radar',
  },
  {
    title: '🎯 How are your budgets looking?',
    body: 'Log today’s spending so Hisaably can warn you before any category hits 80%.',
    badge: 'Budget Guard',
  },
  {
    title: '🤖 Ask Finance AI misses you!',
    body: 'Fresh today entries = smarter AI tips on how to save 20% more this month.',
    badge: 'AI Insights',
  },
  {
    title: '🌙 Quick bedtime wallet check',
    body: 'Before you sleep: anything left in EVC Plus, JEEB, e-Dahab, or your pocket to record?',
    badge: 'Nightly Check',
  },
  {
    title: '🧾 Any bills, rent, or family support today?',
    body: 'Electricity, Wi-Fi, water, or helping someone out — capture it cleanly in one tap.',
    badge: 'Bills Check',
  },
  {
    title: '🪙 Every $1 tracked is a $1 mastered',
    body: 'Even a tiny purchase counts! Tap to keep your running wallet balance exact.',
    badge: 'Balance Check',
  },
  {
    title: '📊 Weekend or workday — cash never sleeps',
    body: "Log today's Cash In & Cash Out so your 7-day trend chart stays spot on.",
    badge: 'Trend Sync',
  },
  {
    title: '⚡ 10-second money check-in',
    body: "No stress, no spreadsheets — just tap, pick a category, and you're done for today!",
    badge: 'Fast Log',
  },
  {
    title: '🏆 Savings goal check!',
    body: 'Did you put anything aside today, or trim an extra spend? Update your progress now.',
    badge: 'Goal Boost',
  },
  {
    title: '🤝 Lent or borrowed money today?',
    body: 'Record IOUs in Goals & IOUs so nobody forgets — friendly and stress-free.',
    badge: 'IOU Guard',
  },
  {
    title: '✨ Fresh slate for tomorrow!',
    body: "Wrap up today's receipts in Hisaably and start tomorrow organized and ahead.",
    badge: 'End of Day',
  },
];

export function getDailyReminderSettings(): DailyReminderSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { enabled: true, hour: 20, minute: 0 };
    const parsed = JSON.parse(raw) as Partial<DailyReminderSettings>;
    return {
      enabled: parsed.enabled ?? true,
      hour: typeof parsed.hour === 'number' ? parsed.hour : 20,
      minute: typeof parsed.minute === 'number' ? parsed.minute : 0,
      dismissedDate: parsed.dismissedDate,
    };
  } catch {
    return { enabled: true, hour: 20, minute: 0 };
  }
}

export function saveDailyReminderSettings(
  patch: Partial<DailyReminderSettings>
): DailyReminderSettings {
  const next = { ...getDailyReminderSettings(), ...patch };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  if (next.enabled && Capacitor.isNativePlatform()) {
    void requestWalletPopupPermission();
  }
  void scheduleNativeDailyReminder(next.enabled, next.hour, next.minute);
  return next;
}

export function dismissReminderForToday(todayIso: string): void {
  saveDailyReminderSettings({ dismissedDate: todayIso });
}

export function isReminderDismissedForToday(todayIso: string): boolean {
  return getDailyReminderSettings().dismissedDate === todayIso;
}

export function syncDailyReminderSchedule(): void {
  const s = getDailyReminderSettings();
  void scheduleNativeDailyReminder(s.enabled, s.hour, s.minute);
}

export function getDailyReminderPrompt(seedDate?: string) {
  const dayNum = seedDate
    ? seedDate.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    : new Date().getDate();
  return REMINDER_PROMPTS[dayNum % REMINDER_PROMPTS.length];
}

export async function triggerTestReminderNotification(): Promise<string> {
  const prompt = getDailyReminderPrompt();
  if (Capacitor.isNativePlatform()) {
    const sent = await sendNativeTestReminder();
    return sent
      ? 'Test reminder notification sent! Check your Android notification shade.'
      : 'Could not send native notification. Ensure Notifications are allowed for Hisaably.';
  }

  if (typeof Notification !== 'undefined') {
    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
    }
    if (perm === 'granted') {
      new Notification(prompt.title, {
        body: prompt.body,
        icon: '/icons/icon-192.png',
      });
      return 'Test browser notification sent!';
    }
  }

  return `Preview: "${prompt.title}" — ${prompt.body}`;
}

const NOTIFIED_KEYS_STORAGE = 'hisaably_status_bar_notified_v1';

export async function notifyStatusBarOnce(
  dedupeKey: string,
  notificationId: number,
  title: string,
  body: string
): Promise<boolean> {
  try {
    const raw = localStorage.getItem(NOTIFIED_KEYS_STORAGE);
    const seen: Record<string, string> = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    if (seen[dedupeKey]) return false;

    let sent = false;
    if (Capacitor.isNativePlatform()) {
      sent = await sendNativeStatusBarNotification(notificationId, title, body);
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, {
        body,
        icon: '/icons/icon-192.png',
      });
      sent = true;
    }

    if (sent) {
      seen[dedupeKey] = new Date().toISOString();
      // Keep only the most recent 50 keys so storage stays tiny
      const entries = Object.entries(seen).slice(-50);
      localStorage.setItem(NOTIFIED_KEYS_STORAGE, JSON.stringify(Object.fromEntries(entries)));
    }
    return sent;
  } catch {
    return false;
  }
}
