package com.ibrahimcowke.hisaably;

import android.app.Notification;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Listens ONLY for real transaction SMS/notifications (IN and OUT) from:
 *   1. Salaam Bank   (e.g. "250 USD, ayaa la dhigay koonto" / "laga jaray")
 *   2. EVC Plus / 192 (e.g. "[-EVCPLUS-] Waxaad $0.04 ka heshay ..." / "u dirtay")
 *   3. e-Dahab       (e.g. "0.18 you have sent to ..." / "you have received")
 *   4. JEEB / 898    (e.g. "[-JEEB-] $0.5 ayaad ka heshay ..." / "u dirtay")
 *
 * All other SMS, OTPs, marketing promos, and unrelated app notifications are ignored.
 */
public class WalletNotificationListener extends NotificationListenerService {

    private static final Pattern AMOUNT_PATTERN = Pattern.compile(
        "(?:\\$\\s*\\d*(?:\\.\\d+)?|\\d+(?:,\\d{3})*(?:\\.\\d{1,4})?\\s*(?:usd|sos|slsh|\\$)|\\b\\d+\\.\\d{1,4}\\b)",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern SALAAM_SENDER = Pattern.compile(
        "\\bsalaam\\b|\\bkoonto\\b",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern SALAAM_ACTION = Pattern.compile(
        "la\\s*dhigay|laga\\s*jaray|lagaa\\s*jaray|laga\\s*saaray|laga\\s*qaaday|ka\\s*baxday|la\\s*diray|la\\s*wareejiyay|u\\s*wareejisay|u\\s*dirtay|koontad(?:a|aada)|deposited|credited|debited|withdrawn|transfer|sent|received|paid",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern EVC_SENDER = Pattern.compile(
        "\\[?-?\\s*(?:evc|vec|eve)[-\\s]*plus\\s*-?\\]?|\\bevcplus\\b|\\b192\\b",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern EVC_ACTION = Pattern.compile(
        "ka\\s*hesh[ae]y|u\\s*dirtay|dirtay|u\\s*wareejisay|wareejisay|ku\\s*shubtay|ku\\s*iibsatay|iibsatay|ku\\s*bixisay|bixisay|siisay|lagaa\\s*jaray|laga\\s*jaray|laguu\\s*soo?\\s*diray|lagaa\\s*soo?\\s*diray|u\\s*soo?\\s*diray|ayaad\\s*hesh[ae]y|hesh[ae]y|ku\\s*dhacay|ka\\s*baxday|sent|received|paid|transferred|transfer",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern EDAHAB_SENDER = Pattern.compile(
        "e-?dahab",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern EDAHAB_ACTION = Pattern.compile(
        "you\\s+have\\s+sent|you\\s+sent|you\\s+have\\s+received|you\\s+received|sent\\s*to|sento|sent\\b|received\\s+from|received\\b|ka\\s*hesh[ae]y|u\\s*dirtay|u\\s*wareejisay|ku\\s*shubtay|bixisay|laguu\\s*soo?\\s*diray|paid|transferred|transfer",
        Pattern.CASE_INSENSITIVE
    );

    private static final Pattern JEEB_SENDER = Pattern.compile(
        "\\[-\\s*jeeb\\s*-\\]|\\bjeeb\\b|\\b898\\b",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern JEEB_ACTION = Pattern.compile(
        "ayaad\\s*ka\\s*hesh[ae]y|ka\\s*hesh[ae]y|ayaad\\s*u\\s*dirtay|u\\s*dirtay|dirtay|u\\s*wareejisay|wareejisay|ku\\s*shubtay|ku\\s*iibsatay|bixisay|siisay|lagaa\\s*jaray|laga\\s*jaray|laguu\\s*soo?\\s*diray|sent|received|paid|transferred|transfer",
        Pattern.CASE_INSENSITIVE
    );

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

    /** Returns provider label if and only if the notification matches one of the 4 allowed SMS types. */
    private static String detectAllowedProvider(String title, String body) {
        String lowerTitle = title.toLowerCase(Locale.ROOT);
        String lowerBody = body.toLowerCase(Locale.ROOT);
        String combined = (lowerTitle + " " + lowerBody).trim();

        // Must contain a monetary amount (avoids OTPs, promos, and chat alerts)
        if (!AMOUNT_PATTERN.matcher(combined).find()) {
            return null;
        }

        if (EDAHAB_SENDER.matcher(combined).find() && EDAHAB_ACTION.matcher(combined).find()) {
            return "eDahab";
        }
        if (JEEB_SENDER.matcher(combined).find() && JEEB_ACTION.matcher(combined).find()) {
            return "JEEB";
        }
        if (EVC_SENDER.matcher(combined).find() && EVC_ACTION.matcher(combined).find()) {
            return "EVC Plus";
        }
        if (SALAAM_SENDER.matcher(combined).find() && SALAAM_ACTION.matcher(combined).find()) {
            return "Salaam Bank";
        }
        return null;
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

        // Android 10–17 SMS apps (Google Messages / Samsung Messages) often store
        // the latest SMS text inside MessagingStyle EXTRA_MESSAGES instead of EXTRA_BIG_TEXT.
        String msgSender = "";
        String msgText = "";
        Parcelable[] messages = extras.getParcelableArray(Notification.EXTRA_MESSAGES);
        if (messages != null && messages.length > 0) {
            Parcelable last = messages[messages.length - 1];
            if (last instanceof Bundle) {
                Bundle b = (Bundle) last;
                msgText = charSeqToString(b.getCharSequence("text"));
                msgSender = charSeqToString(b.getCharSequence("sender"));
            }
        }

        if (title.isEmpty() && !msgSender.isEmpty()) {
            title = msgSender;
        }
        String combinedText = !msgText.isEmpty()
            ? msgText
            : buildCombinedText(text, bigText, subText);
        if (combinedText.isEmpty() && title.isEmpty()) {
            return;
        }

        // Group summaries just repeat child content; skip them.
        if ((notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0) {
            return;
        }

        String provider = detectAllowedProvider(title, combinedText);
        if (provider == null) {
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
                provider,
                title,
                combinedText
            );
        }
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
