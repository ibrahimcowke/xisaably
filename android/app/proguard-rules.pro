# Hisaably — ProGuard / R8 Rules for Release Builds

# Keep JavaScriptInterface bridge used by WebView (printing, CSV export, status bar theming)
-keepclassmembers class com.ibrahimcowke.hisaably.MainActivity$HisaablyNativeBridge {
    @android.webkit.JavascriptInterface public *;
}
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Keep Capacitor custom plugin, background listener, and receivers
-keep class com.ibrahimcowke.hisaably.WalletListenerPlugin { *; }
-keep class com.ibrahimcowke.hisaably.WalletNotificationListener { *; }
-keep class com.ibrahimcowke.hisaably.WalletAlertBus { *; }
-keep class com.ibrahimcowke.hisaably.WalletAlertBus$* { *; }
-keep class com.ibrahimcowke.hisaably.WalletPopupNotifier { *; }
-keep class com.ibrahimcowke.hisaably.DailyReminderReceiver { *; }
-keep class com.ibrahimcowke.hisaably.MainActivity { *; }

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
