import { Capacitor } from '@capacitor/core';
import {
  scheduleNativeDailyReminder,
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
    title: 'Any spending or income today?',
    body: 'Did you pay with EVC Plus, JEEB, eDahab, Bank, or Cash? Record it before you forget!',
    badge: 'Evening Reminder',
  },
  {
    title: 'Keep your cashbook up to date',
    body: 'Coffee, groceries, transport, or salary — logging today makes your monthly report smarter.',
    badge: 'Smart Habit',
  },
  {
    title: 'Quick 10-second money check-in',
    body: 'No entries logged for today yet. Tap below to add one or mark today as zero-spend.',
    badge: 'Today’s Ledger',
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
        icon: '/pwa-192x192.png',
      });
      return 'Test browser notification sent!';
    }
  }

  return `Preview: "${prompt.title}" — ${prompt.body}`;
}
