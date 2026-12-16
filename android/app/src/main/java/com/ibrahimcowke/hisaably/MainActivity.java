package com.ibrahimcowke.hisaably;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WalletListenerPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        applySystemBars(false, "#FFFBEB");

        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(new HisaablyNativeBridge(), "HisaablyNative");
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }

    private void applySystemBars(boolean isDark, String surfaceHex) {
        Window window = getWindow();
        if (window == null) return;
        WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            // Light themes -> dark icons (true); Dark themes -> white icons (false)
            controller.setAppearanceLightStatusBars(!isDark);
            controller.setAppearanceLightNavigationBars(!isDark);
        }
        if (surfaceHex != null && !surfaceHex.isEmpty()) {
            try {
                int color = Color.parseColor(surfaceHex);
                window.getDecorView().setBackgroundColor(color);
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().setBackgroundColor(color);
                }
            } catch (IllegalArgumentException ignored) {
                // ignore invalid color hex
            }
        }
    }

    private class HisaablyNativeBridge {
        @JavascriptInterface
        public void setSystemBars(final boolean isDark, final String surfaceHex) {
            runOnUiThread(() -> applySystemBars(isDark, surfaceHex));
        }

        @JavascriptInterface
        public boolean printPage(final String jobName) {
            final String title = (jobName == null || jobName.trim().isEmpty())
                    ? "Hisaably Statement"
                    : jobName.trim();
            runOnUiThread(() -> {
                try {
                    WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                    if (webView == null) return;
                    PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                    if (printManager == null) return;
                    PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(title);
                    printManager.print(title, adapter, new PrintAttributes.Builder().build());
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Print failed: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
            return true;
        }

        @JavascriptInterface
        public boolean saveFile(final String filename, final String content, final String mimeType) {
            try {
                String safeName = (filename == null || filename.trim().isEmpty())
                        ? "Hisaably_Export.csv"
                        : filename.trim();
                String safeMime = (mimeType == null || mimeType.trim().isEmpty())
                        ? "text/csv"
                        : mimeType.split(";")[0].trim();

                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);

                ContentResolver resolver = getContentResolver();
                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) {
                    throw new IllegalStateException("Could not create file in Downloads");
                }

                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out == null) {
                        throw new IllegalStateException("Could not open Downloads stream");
                    }
                    out.write(content.getBytes(StandardCharsets.UTF_8));
                    out.flush();
                }

                runOnUiThread(() ->
                        Toast.makeText(MainActivity.this, "Saved to Downloads: " + safeName, Toast.LENGTH_LONG).show()
                );
                return true;
            } catch (Exception e) {
                runOnUiThread(() ->
                        Toast.makeText(MainActivity.this, "Export failed: " + e.getMessage(), Toast.LENGTH_LONG).show()
                );
                return false;
            }
        }
    }
}
