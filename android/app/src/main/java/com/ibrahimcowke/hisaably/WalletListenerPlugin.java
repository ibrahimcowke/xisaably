package com.ibrahimcowke.hisaably;

import android.Manifest;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.List;

@CapacitorPlugin(
    name = "WalletListener",
    permissions = {
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        )
    }
)
public class WalletListenerPlugin extends Plugin {

    private final WalletAlertBus.Listener busListener = alert -> {
        if (alert != null) {
            notifyListeners("walletAlert", alert);
        }
    };

    @Override
    public void load() {
        WalletAlertBus.getInstance().setListener(busListener);
        WalletPopupNotifier.ensureChannel(getContext());
        DailyReminderReceiver.ensureChannel(getContext());
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        WalletAlertBus.getInstance().setAppInForeground(true);
        WalletPopupNotifier.resetPendingCount(getContext());
    }

    @Override
    protected void handleOnPause() {
        WalletAlertBus.getInstance().setAppInForeground(false);
        super.handleOnPause();
    }

    @Override
    protected void handleOnDestroy() {
        WalletAlertBus.getInstance().clearListener(busListener);
        super.handleOnDestroy();
    }

    @PluginMethod
    public void isPermissionGranted(PluginCall call) {
        boolean granted = isNotificationServiceEnabled();
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        ret.put("popupsGranted", WalletPopupNotifier.canPost(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void requestPopupPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33
            && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "popupPermissionCallback");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("popupsGranted", WalletPopupNotifier.canPost(getContext()));
        call.resolve(ret);
    }

    @PermissionCallback
    private void popupPermissionCallback(PluginCall call) {
        boolean canPost = WalletPopupNotifier.canPost(getContext());
        if (!canPost) {
            openAppNotificationSettingsIntent();
        }
        JSObject ret = new JSObject();
        ret.put("popupsGranted", canPost);
        call.resolve(ret);
    }

    @PluginMethod
    public void scheduleDailyReminder(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", true));
        int hour = call.getInt("hour", 20);
        int minute = call.getInt("minute", 0);
        DailyReminderReceiver.schedule(getContext(), enabled, hour, minute);
        JSObject ret = new JSObject();
        ret.put("scheduled", enabled);
        call.resolve(ret);
    }

    @PluginMethod
    public void sendTestReminder(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33
            && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "sendTestReminderCallback");
            return;
        }
        boolean sent = DailyReminderReceiver.showReminderNow(getContext());
        JSObject ret = new JSObject();
        ret.put("sent", sent);
        call.resolve(ret);
    }

    @PermissionCallback
    private void sendTestReminderCallback(PluginCall call) {
        boolean sent = DailyReminderReceiver.showReminderNow(getContext());
        if (!sent) {
            openAppNotificationSettingsIntent();
        }
        JSObject ret = new JSObject();
        ret.put("sent", sent);
        call.resolve(ret);
    }

    private void openAppNotificationSettingsIntent() {
        try {
            Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        } catch (Exception ignored) {
            // ignore if unavailable
        }
    }

    @PluginMethod
    public void showStatusBarNotification(PluginCall call) {
        String title = call.getString("title", "Hisaably");
        String body = call.getString("body", "");
        int id = call.getInt("id", 42010);
        if (Build.VERSION.SDK_INT >= 33
            && getPermissionState("notifications") != PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("sent", false);
            call.resolve(ret);
            return;
        }
        boolean sent = DailyReminderReceiver.showStatusBarNotification(getContext(), id, title, body);
        JSObject ret = new JSObject();
        ret.put("sent", sent);
        call.resolve(ret);
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS);
                intent.putExtra(
                    Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME,
                    new ComponentName(getContext(), WalletNotificationListener.class).flattenToString()
                );
            } else {
                intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        } catch (Exception e) {
            Intent fallback = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(fallback);
        }
        JSObject ret = new JSObject();
        ret.put("opened", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void consumeQueuedAlerts(PluginCall call) {
        List<JSObject> queued = WalletAlertBus.getInstance().consumeQueuedAlerts(getContext());
        JSArray arr = new JSArray();
        for (JSObject item : queued) {
            arr.put(item);
        }
        JSObject ret = new JSObject();
        ret.put("alerts", arr);
        call.resolve(ret);
    }

    private boolean isNotificationServiceEnabled() {
        String pkgName = getContext().getPackageName();
        String flat = Settings.Secure.getString(
            getContext().getContentResolver(),
            "enabled_notification_listeners"
        );
        if (flat == null || flat.isEmpty()) {
            return false;
        }
        String[] names = flat.split(":");
        for (String name : names) {
            ComponentName cn = ComponentName.unflattenFromString(name);
            if (cn != null && pkgName.equals(cn.getPackageName())) {
                return true;
            }
        }
        return false;
    }
}
