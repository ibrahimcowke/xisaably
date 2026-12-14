# Hisaably — ProGuard / R8 Rules for Release Builds

# Keep JavaScriptInterface bridge used by WebView (printing, CSV export, status bar theming)
-keepclassmembers class com.hisaably.cashbook.MainActivity$HisaablyNativeBridge {
    @android.webkit.JavascriptInterface public *;
}
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Keep Capacitor custom plugin, background listener, and receivers
-keep class com.hisaably.cashbook.WalletListenerPlugin { *; }
-keep class com.hisaably.cashbook.WalletNotificationListener { *; }
-keep class com.hisaably.cashbook.WalletAlertBus { *; }
-keep class com.hisaably.cashbook.WalletAlertBus$* { *; }
-keep class com.hisaably.cashbook.WalletPopupNotifier { *; }
-keep class com.hisaably.cashbook.DailyReminderReceiver { *; }
-keep class com.hisaably.cashbook.MainActivity { *; }

# Keep Capacitor plugin annotations & methods
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
}

# Preserve line numbers for Crashlytics / Play Console stack traces
-keepattributes SourceFile,LineNumberTable
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
