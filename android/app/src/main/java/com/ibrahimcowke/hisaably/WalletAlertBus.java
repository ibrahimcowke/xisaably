package com.ibrahimcowke.hisaably;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Thread-safe singleton that delivers live wallet notification alerts to the
 * active Capacitor plugin listener, or persists them in SharedPreferences when
 * the WebView is closed or backgrounded.
 */
public class WalletAlertBus {

    public interface Listener {
        void onWalletAlert(JSObject alert);
    }

    private static final String PREFS_NAME = "hisaably_wallet_alert_queue";
    private static final String KEY_ALERTS = "alerts";
    private static final int MAX_QUEUED_ALERTS = 50;

    private static final WalletAlertBus INSTANCE = new WalletAlertBus();

    private Listener liveListener;
    private volatile boolean appInForeground = false;

    private WalletAlertBus() {}

    public void setAppInForeground(boolean foreground) {
        this.appInForeground = foreground;
    }

    public boolean isAppInForeground() {
        return appInForeground;
    }

    public static WalletAlertBus getInstance() {
        return INSTANCE;
    }

    public synchronized void setListener(Listener listener) {
        this.liveListener = listener;
    }

    public synchronized void clearListener(Listener listener) {
        if (this.liveListener == listener) {
            this.liveListener = null;
        }
    }

    public void emitOrQueue(
        Context context,
        String packageName,
        String title,
        String text,
        long timestamp
    ) {
        JSObject payload = new JSObject();
        payload.put("packageName", packageName != null ? packageName : "");
        payload.put("title", title != null ? title : "");
        payload.put("text", text != null ? text : "");
        payload.put("timestamp", timestamp);

        Listener currentListener;
        synchronized (this) {
            currentListener = this.liveListener;
        }

        // Only deliver live when the WebView is visible; otherwise persist so the
        // Quick Tag sheet opens for every queued alert when the user taps the pop-up.
        if (currentListener != null && appInForeground) {
            try {
                currentListener.onWalletAlert(payload);
                return;
            } catch (Exception ignored) {
                // Fall through to persistent queue if live delivery fails
            }
        }

        if (context != null) {
            enqueuePersisted(context.getApplicationContext(), payload);
        }
    }

    private synchronized void enqueuePersisted(Context context, JSObject payload) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_ALERTS, "[]");
        JSONArray array;
        try {
            array = new JSONArray(raw);
        } catch (JSONException e) {
            array = new JSONArray();
        }

        try {
            JSONObject obj = new JSONObject(payload.toString());
            array.put(obj);
        } catch (JSONException e) {
            return;
        }

        // Trim oldest entries if queue exceeds cap
        if (array.length() > MAX_QUEUED_ALERTS) {
            JSONArray trimmed = new JSONArray();
            int start = array.length() - MAX_QUEUED_ALERTS;
            for (int i = start; i < array.length(); i++) {
                trimmed.put(array.opt(i));
            }
            array = trimmed;
        }

        prefs.edit().putString(KEY_ALERTS, array.toString()).apply();
    }

    public synchronized List<JSObject> consumeQueuedAlerts(Context context) {
        List<JSObject> result = new ArrayList<>();
        if (context == null) {
            return result;
        }

        SharedPreferences prefs = context.getApplicationContext()
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_ALERTS, "[]");
        prefs.edit().remove(KEY_ALERTS).apply();

        try {
            JSONArray array = new JSONArray(raw);
            for (int i = 0; i < array.length(); i++) {
                JSONObject obj = array.optJSONObject(i);
                if (obj != null) {
                    result.add(JSObject.fromJSONObject(obj));
                }
            }
        } catch (JSONException ignored) {
            // Return whatever was parsed
        }
        return result;
    }
}
