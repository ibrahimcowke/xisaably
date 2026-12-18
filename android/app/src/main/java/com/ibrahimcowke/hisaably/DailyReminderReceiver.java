package com.ibrahimcowke.hisaably;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import java.util.Calendar;

/**
 * Fires a friendly daily reminder notification ("Did you make any transaction today?")
 * so users remember to log their daily cash in and expenses.
 */
public class DailyReminderReceiver extends BroadcastReceiver {

    public static final String CHANNEL_ID = "hisaably_daily_reminders_v2";
    private static final int NOTIFICATION_ID = 42001;
    private static final int ALARM_REQUEST_CODE = 42002;
    private static final String PREFS_NAME = "hisaably_daily_reminder_prefs";
    private static final String KEY_ENABLED = "enabled";
    private static final String KEY_HOUR = "hour";
    private static final String KEY_MINUTE = "minute";

    private static final String[][] MESSAGES = new String[][] {
        {
            "☕ Shaah, lunch, or a bajaj ride today?",
            "Don't let tiny spends sneak away! Tap to log today's Cash Out in 5 seconds."
        },
        {
            "💸 Did money move today?",
            "EVC Plus, JEEB, e-Dahab, Salaam Bank, or Cash — keep your cashbook 100% honest!"
        },
        {
            "🔥 Keep your money streak alive!",
            "One quick entry today keeps your monthly Income & Expense report crystal clear."
        },
        {
            "🎉 Got paid or received a transfer?",
            "Awesome! Drop it into Cash In and watch your Net Worth & savings rate climb."
        },
        {
            "🧠 Future You says thank you!",
            "10 seconds right now saves 10 minutes of guessing where your cash went this week."
        },
        {
            "🕵️‍♂️ Where did today's dollars go?",
            "Snacks, airtime, groceries, or coffee — catch the small leaks before they add up."
        },
        {
            "🎯 How are your budgets looking?",
            "Log today's spending so Hisaably can warn you before any category hits 80%."
        },
        {
            "🤖 Ask Finance AI misses you!",
            "Fresh today entries = smarter AI tips on how to save 20% more this month."
        },
        {
            "🌙 Quick bedtime wallet check",
            "Before you sleep: anything left in EVC Plus, JEEB, e-Dahab, or your pocket to record?"
        },
        {
            "🧾 Any bills, rent, or family support today?",
            "Electricity, Wi-Fi, water, or helping someone out — capture it cleanly in one tap."
        },
        {
            "🪙 Every $1 tracked is a $1 mastered",
            "Even a tiny purchase counts! Tap to keep your running wallet balance exact."
        },
        {
            "📊 Weekend or workday — cash never sleeps",
            "Log today's Cash In & Cash Out so your 7-day trend chart stays spot on."
        },
        {
            "⚡ 10-second money check-in",
            "No stress, no spreadsheets — just tap, pick a category, and you're done for today!"
        },
        {
            "🏆 Savings goal check!",
            "Did you put anything aside today, or trim an extra spend? Update your progress now."
        },
        {
            "🤝 Lent or borrowed money today?",
            "Record IOUs in Goals & IOUs so nobody forgets — friendly and stress-free."
        },
        {
            "✨ Fresh slate for tomorrow!",
            "Wrap up today's receipts in Hisaably and start tomorrow organized and ahead."
        },
    };

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null) return;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        boolean enabled = prefs.getBoolean(KEY_ENABLED, true);
        int hour = prefs.getInt(KEY_HOUR, 20);
        int minute = prefs.getInt(KEY_MINUTE, 0);

        String action = intent != null ? intent.getAction() : null;
        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
            || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            if (enabled) {
                schedule(context, true, hour, minute);
            }
            return;
        }

        if (!enabled) {
            return;
        }
        showReminderNow(context);
        // Reschedule for the next day so Doze mode never drops future reminders
        schedule(context, true, hour, minute);
    }

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CHANNEL_ID) != null) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "Hisaably Alerts & Reminders",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Status bar notifications for daily reminders, budget alerts, and recurring entries");
        channel.enableVibration(true);
        channel.enableLights(true);
        channel.setShowBadge(true);
        nm.createNotificationChannel(channel);
    }

    public static boolean showReminderNow(Context context) {
        int idx = Calendar.getInstance().get(Calendar.DAY_OF_YEAR) % MESSAGES.length;
        String title = MESSAGES[idx][0];
        String body = MESSAGES[idx][1];
        return showStatusBarNotification(context, NOTIFICATION_ID, title, body);
    }

    public static boolean showStatusBarNotification(
        Context context,
        int notificationId,
        String title,
        String body
    ) {
        if (context == null) return false;
        if (Build.VERSION.SDK_INT >= 33
            && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) {
            return false;
        }

        ensureChannel(context);

        PendingIntent pi = WalletPopupNotifier.buildOpenAppPendingIntent(
            context,
            notificationId,
            false
        );

        int accent = ContextCompat.getColor(context, R.color.ic_launcher_background);
        Bitmap largeIcon = BitmapFactory.decodeResource(context.getResources(), R.mipmap.ic_launcher);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_wallet)
            .setLargeIcon(largeIcon)
            .setColor(accent)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setContentIntent(pi);

        try {
            NotificationManagerCompat.from(context).notify(notificationId, builder.build());
            return true;
        } catch (SecurityException ignored) {
            return false;
        }
    }

    public static void schedule(Context context, boolean enabled, int hour, int minute) {
        if (context == null) return;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
            .putBoolean(KEY_ENABLED, enabled)
            .putInt(KEY_HOUR, hour)
            .putInt(KEY_MINUTE, minute)
            .apply();

        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;

        Intent intent = new Intent(context, DailyReminderReceiver.class);
        PendingIntent pi = PendingIntent.getBroadcast(
            context,
            ALARM_REQUEST_CODE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        alarmManager.cancel(pi);
        if (!enabled) return;

        ensureChannel(context);
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, Math.max(0, Math.min(23, hour)));
        cal.set(Calendar.MINUTE, Math.max(0, Math.min(59, minute)));
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis()) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            alarmManager.setAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP,
                cal.getTimeInMillis(),
                pi
            );
        } else {
            alarmManager.set(
                AlarmManager.RTC_WAKEUP,
                cal.getTimeInMillis(),
                pi
            );
        }
    }
}
