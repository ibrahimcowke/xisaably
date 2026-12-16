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
            "Did you make any transaction today?",
            "Take 10 seconds to log today's Cash In or Cash Out so your balance stays accurate."
        },
        {
            "Quick evening check-in",
            "Did you pay with EVC Plus, JEEB, e-Dahab, or Cash today? Tap to record it before you forget!"
        },
        {
            "Keep your cashbook up to date",
            "Any coffee, groceries, transport, or income from today? Log it now in Hisaably."
        },
        {
            "Don't lose track of today's spending",
            "A quick entry today makes your monthly Income & Expense report much smarter."
        },
        {
            "Small expenses add up fast",
            "Grabbed tea, snacks, airtime, or a ride today? Record it while it's fresh in your mind."
        },
        {
            "Got paid today?",
            "Salary, freelance, business sale, or transfer received? Add it to Cash In and watch your savings grow."
        },
        {
            "Before you close your day",
            "Double-check your Salaam Bank, EVC Plus, e-Dahab, and JEEB balances with a quick entry."
        },
        {
            "10 seconds to peace of mind",
            "Future you will thank you for logging today's transactions right now."
        },
        {
            "How did your wallet move today?",
            "Open Hisaably to record anything you spent, received, or transferred today."
        },
        {
            "Stay ahead of your budget",
            "Keeping today's expenses updated helps catch overspending before the month ends."
        },
        {
            "Missing an entry from today?",
            "Even a $1 purchase counts! Tap to keep your running balance exact."
        },
        {
            "Wrap up today's cashbook",
            "Log your last receipt or bill payment so tomorrow starts fresh and organized."
        },
        {
            "Your AI advisor needs fresh data",
            "Add today's income and expenses so Ask Finance AI can give you sharper insights."
        },
        {
            "Track every dollar, save more",
            "Check your pockets and mobile wallets — anything left to record from today?"
        },
        {
            "Any bills or transfers today?",
            "Rent, electricity, internet, water, or family support — capture it in one tap."
        },
        {
            "Daily money habit check",
            "Consistency builds wealth. Log today's transactions in Hisaably before heading to bed."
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
