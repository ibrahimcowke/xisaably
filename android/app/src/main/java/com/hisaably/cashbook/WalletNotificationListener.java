package com.hisaably.cashbook;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Listens for incoming EVC Plus, JEEB, and eDahab wallet notifications
 * in the background and forwards matching alerts to WalletAlertBus.
 */
public class WalletNotificationListener extends NotificationListenerService {

    private static final String[] WALLET_KEYWORDS = new String[] {
        "evc",
        "hormuud",
        "waafi",
        "jeeb",
        "somtel",
        "edahab",
        "e-dahab",
    };

    /** Remembers recently handled notification key+text pairs so that the same
     *  notification being re-posted/updated by the wallet app is not counted twice,
     *  while genuinely new repeated sends (new key or new post) are still captured. */
    private static final Map<String, Long> RECENT = new LinkedHashMap<String, Long>() {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Long> eldest) {
            return size() > 60;
        }
    };

    private static synchronized boolean isRepost(String signature, long now) {
        Long prev = RECENT.get(signature);
        RECENT.put(signature, now);
        return prev != null && now - prev < 15000;
    }

    private static String providerLabel(String haystack) {
        if (haystack.contains("jeeb") || haystack.contains("somtel")) return "JEEB";
        if (haystack.contains("edahab") || haystack.contains("e-dahab")) return "eDahab";
        if (haystack.contains("evc") || haystack.contains("hormuud") || haystack.contains("waafi")) return "EVC Plus";
        return "Wallet";
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null || sbn.getNotification() == null) {
            return;
        }

        String packageName = sbn.getPackageName();
        if (packageName == null || packageName.equals(getPackageName())) {
            return;
        }

        Notification notification = sbn.getNotification();
        Bundle extras = notification.extras;
        if (extras == null) {
            return;
        }

        String title = charSeqToString(extras.getCharSequence(Notification.EXTRA_TITLE));
        String text = charSeqToString(extras.getCharSequence(Notification.EXTRA_TEXT));
        String bigText = charSeqToString(extras.getCharSequence(Notification.EXTRA_BIG_TEXT));
        String subText = charSeqToString(extras.getCharSequence(Notification.EXTRA_SUB_TEXT));

        String combinedText = buildCombinedText(text, bigText, subText);
        if (combinedText.isEmpty() && title.isEmpty()) {
            return;
        }

        String searchable = (packageName + " " + title + " " + combinedText).toLowerCase(Locale.ROOT);
        if (!matchesWalletKeyword(searchable)) {
            return;
        }

        // Group summaries just repeat child content; skip them.
        if ((notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0) {
            return;
        }

        String signature = sbn.getKey() + "|" + combinedText;
        if (isRepost(signature, System.currentTimeMillis())) {
            return;
        }

        WalletAlertBus bus = WalletAlertBus.getInstance();
        bus.emitOrQueue(
            getApplicationContext(),
            packageName,
            title,
            combinedText,
            sbn.getPostTime()
        );

        if (!bus.isAppInForeground()) {
            WalletPopupNotifier.showAlertPopup(
                getApplicationContext(),
                providerLabel(searchable),
                title,
                combinedText
            );
        }
    }

    private static boolean matchesWalletKeyword(String haystack) {
        for (String kw : WALLET_KEYWORDS) {
            if (haystack.contains(kw)) {
                return true;
            }
        }
        return false;
    }

    private static String charSeqToString(CharSequence cs) {
        return cs == null ? "" : cs.toString().trim();
    }

    private static String buildCombinedText(String text, String bigText, String subText) {
        if (!bigText.isEmpty()) {
            if (!text.isEmpty() && !bigText.contains(text)) {
                return text + " " + bigText;
            }
            return bigText;
        }
        if (!text.isEmpty()) {
            return subText.isEmpty() || text.contains(subText) ? text : text + " " + subText;
        }
        return subText;
    }
}
