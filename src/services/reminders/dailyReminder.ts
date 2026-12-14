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
    title: 'Did you make any transaction today?',
    body: 'Take 10 seconds to log today’s Cash In or Cash Out so your balance stays accurate.',
    badge: 'Daily Check-In',
  },
  {
    title: 'Quick evening check-in',
    body: 'Did you pay with EVC Plus, JEEB, e-Dahab, or Cash today? Tap to record it before you forget!',
    badge: 'Evening Reminder',
  },
  {
    title: 'Keep your cashbook up to date',
    body: 'Any coffee, groceries, transport, or income from today? Log it now in Hisaably.',
    badge: 'Smart Habit',
  },
  {
    title: "Don't lose track of today's spending",
    body: 'A quick entry today makes your monthly Income & Expense report much smarter.',
    badge: 'Smart Report',
  },
  {
    title: 'Small expenses add up fast',
    body: "Grabbed tea, snacks, airtime, or a ride today? Record it while it's fresh in your mind.",
    badge: 'Daily Tip',
  },
  {
    title: 'Got paid today?',
    body: 'Salary, freelance, business sale, or transfer received? Add it to Cash In and watch your savings grow.',
    badge: 'Income Check',
  },
  {
    title: 'Before you close your day',
    body: 'Double-check your Salaam Bank, EVC Plus, e-Dahab, and JEEB balances with a quick entry.',
    badge: 'Wallet Check',
  },
  {
    title: '10 seconds to peace of mind',
    body: "Future you will thank you for logging today's transactions right now.",
    badge: 'Quick Log',
  },
  {
    title: 'How did your wallet move today?',
    body: 'Open Hisaably to record anything you spent, received, or transferred today.',
    badge: 'Today’s Ledger',
  },
  {
    title: 'Stay ahead of your budget',
    body: "Keeping today's expenses updated helps catch overspending before the month ends.",
    badge: 'Budget Health',
  },
  {
    title: 'Missing an entry from today?',
    body: 'Even a $1 purchase counts! Tap to keep your running balance exact.',
    badge: 'Balance Check',
  },
  {
    title: "Wrap up today's cashbook",
    body: 'Log your last receipt or bill payment so tomorrow starts fresh and organized.',
    badge: 'End of Day',
  },
  {
    title: 'Your AI advisor needs fresh data',
    body: "Add today's income and expenses so Ask Finance AI can give you sharper insights.",
    badge: 'AI Insights',
  },
  {
    title: 'Track every dollar, save more',
    body: 'Check your pockets and mobile wallets — anything left to record from today?',
    badge: 'Savings Habit',
  },
  {
    title: 'Any bills or transfers today?',
    body: 'Rent, electricity, internet, water, or family support — capture it in one tap.',
    badge: 'Bills Check',
  },
  {
    title: 'Daily money habit check',
    body: "Consistency builds wealth. Log today's transactions in Hisaably before heading to bed.",
    badge: 'Wealth Habit',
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
