package com.ibrahimcowke.hisaably;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import java.util.Collections;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Posts a heads-up "Tag this wallet alert" pop-up notification for every
 * captured EVC Plus / JEEB / eDahab transaction, so each send or receipt
 * can be tagged immediately, even when Hisaably is closed.
 */
public final class WalletPopupNotifier {

    public static final String CHANNEL_ID = "hisaably_wallet_alerts";
    public static final String EXTRA_OPEN_WALLET_TAG = "hisaably_open_wallet_tag";
    private static final String GROUP_KEY = "com.ibrahimcowke.hisaably.WALLET_ALERTS";
    private static final int SUMMARY_ID = 41000;
    private static final AtomicInteger NEXT_ID = new AtomicInteger(41001);
    private static final AtomicInteger PENDING_COUNT = new AtomicInteger(0);
    private static final Set<Integer> ACTIVE_IDS = Collections.newSetFromMap(new ConcurrentHashMap<>());

    private WalletPopupNotifier() {}

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CHANNEL_ID) != null) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "Wallet Alerts to Tag",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Pop-up prompts to tag EVC Plus, JEEB, and eDahab transactions");
        channel.enableVibration(true);
        channel.enableLights(true);
        channel.setShowBadge(true);
        nm.createNotificationChannel(channel);
    }

    public static boolean canPost(Context context) {
        if (Build.VERSION.SDK_INT >= 33
            && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        return NotificationManagerCompat.from(context).areNotificationsEnabled();
    }

    public static void resetPendingCount(Context context) {
        PENDING_COUNT.set(0);
        try {
            NotificationManagerCompat nm = NotificationManagerCompat.from(context);
            nm.cancel(SUMMARY_ID);
            for (Integer id : ACTIVE_IDS) {
                if (id != null) {
                    nm.cancel(id);
                }
            }
            ACTIVE_IDS.clear();
        } catch (Exception ignored) {
            // ignore
        }
    }

    public static PendingIntent buildOpenAppPendingIntent(
        Context context,
        int requestCode,
        boolean openWalletTag
    ) {
        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setAction(Intent.ACTION_MAIN);
        openIntent.addCategory(Intent.CATEGORY_LAUNCHER);
        openIntent.setFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED
        );
        if (openWalletTag) {
            openIntent.putExtra(EXTRA_OPEN_WALLET_TAG, true);
        }
        return PendingIntent.getActivity(
            context,
            requestCode,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    public static void showAlertPopup(Context context, String providerLabel, String title, String text) {
        if (context == null || !canPost(context)) return;
        ensureChannel(context);

        int id = NEXT_ID.getAndIncrement();
        PendingIntent pi = buildOpenAppPendingIntent(context, id, true);
        PendingIntent summaryPi = buildOpenAppPendingIntent(context, SUMMARY_ID, true);

        String body = (text == null || text.isEmpty()) ? title : text;
        int pending = PENDING_COUNT.incrementAndGet();
        int accent = ContextCompat.getColor(context, R.color.ic_launcher_background);
        Bitmap largeIcon = BitmapFactory.decodeResource(context.getResources(), R.mipmap.ic_launcher);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_wallet)
            .setLargeIcon(largeIcon)
            .setColor(accent)
            .setContentTitle(providerLabel + " transaction · Tap to tag")
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setGroup(GROUP_KEY)
            .setContentIntent(pi);

        NotificationCompat.Builder summary = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_wallet)
            .setLargeIcon(largeIcon)
            .setColor(accent)
            .setContentTitle("Hisaably")
            .setContentText(pending + " wallet " + (pending == 1 ? "alert" : "alerts") + " waiting to be tagged")
            .setGroup(GROUP_KEY)
            .setGroupSummary(true)
            .setAutoCancel(true)
            .setContentIntent(summaryPi);

        try {
            NotificationManagerCompat nm = NotificationManagerCompat.from(context);
            ACTIVE_IDS.add(id);
            nm.notify(id, builder.build());
            nm.notify(SUMMARY_ID, summary.build());
        } catch (SecurityException ignored) {
            // permission revoked between check and notify
        }
    }
}
