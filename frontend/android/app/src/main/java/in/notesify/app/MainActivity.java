package in.notesify.app;

import android.content.Intent;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.view.Display;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final int MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB
    private static final Set<String> SUPPORTED_EXTS = new HashSet<>(
        Arrays.asList("md", "markdown", "txt", "html", "htm")
    );
    private static final Set<String> SUPPORTED_MIMES = new HashSet<>(
        Arrays.asList("text/plain", "text/markdown", "text/x-markdown", "text/html")
    );

    private String pendingOpenFileJson = null;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setupSystemBars();
        preventDoubleKeyboardInsets();
        enableHighRefreshRate();
        registerFileBridge();
        registerSelectionBridge();
        handleIncomingFileIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleIncomingFileIntent(intent);
    }

    private void preventDoubleKeyboardInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(getWindow().getDecorView(), (view, insets) -> {
            view.setPadding(0, 0, 0, 0);
            return insets;
        });
        getWindow().getDecorView().requestApplyInsets();
    }

    /**
     * Styles the native Android status bar and navigation bar to match Notesify's dark theme.
     */
    private void setupSystemBars() {
        Window window = getWindow();
        window.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS);
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.setStatusBarColor(Color.parseColor("#09090b"));
        window.setNavigationBarColor(Color.parseColor("#09090b"));

        // Ensure white/light status bar and navigation bar icons on dark #09090b
        androidx.core.view.WindowInsetsControllerCompat controller = 
            androidx.core.view.WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        }
    }

    /**
     * Unlocks 90Hz / 120Hz / 144Hz display modes on high-refresh-rate Android devices.
     */
    private void enableHighRefreshRate() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Window window = getWindow();
            Display display = getWindowManager().getDefaultDisplay();
            Display.Mode[] modes = display.getSupportedModes();
            Display.Mode maxMode = null;
            float maxRefreshRate = 60.0f;

            for (Display.Mode mode : modes) {
                if (mode.getRefreshRate() > maxRefreshRate) {
                    maxRefreshRate = mode.getRefreshRate();
                    maxMode = mode;
                }
            }

            if (maxMode != null) {
                WindowManager.LayoutParams params = window.getAttributes();
                params.preferredDisplayModeId = maxMode.getModeId();
                window.setAttributes(params);
            }
        }
    }

    private void registerSelectionBridge() {
        if (this.bridge == null || this.bridge.getWebView() == null) return;

        if (this.bridge.getWebView() instanceof NotesifyWebView) {
            final NotesifyWebView webView = (NotesifyWebView) this.bridge.getWebView();
            webView.addJavascriptInterface(new Object() {
                @JavascriptInterface
                public void setEditorSelectionActive(boolean active) {
                    webView.setSuppressEditorSelectionMenu(active);
                }
            }, "NotesifySelectionGuard");
        }
    }

    private void registerFileBridge() {
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(new Object() {
                @JavascriptInterface
                public String consumePending() {
                    String payload = pendingOpenFileJson;
                    pendingOpenFileJson = null;
                    return payload;
                }
            }, "NotesifyAndroidFile");
        }
    }

    private void handleIncomingFileIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (!Intent.ACTION_VIEW.equals(action) && !Intent.ACTION_SEND.equals(action)) {
            return;
        }

        Uri uri = Intent.ACTION_VIEW.equals(action)
            ? intent.getData()
            : intent.getParcelableExtra(Intent.EXTRA_STREAM);

        if (uri == null) {
            if (Intent.ACTION_SEND.equals(action)) {
                String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
                if (sharedText != null && !sharedText.trim().isEmpty()) {
                    String title = intent.getStringExtra(Intent.EXTRA_SUBJECT);
                    String filename = (title != null && !title.trim().isEmpty())
                        ? title.trim() + ".txt"
                        : "Shared note.txt";
                    emitFilePayload(buildSupportedPayload(filename, "text/plain", sharedText));
                }
            }
            return;
        }

        String scheme = uri.getScheme();
        if (!"content".equals(scheme) && !"file".equals(scheme)) {
            // Deep links (notesify://, https://) are handled by Capacitor's appUrlOpen.
            return;
        }

        String name = resolveDisplayName(uri);
        String mimeType = intent.getType();
        if (mimeType == null) {
            mimeType = getContentResolver().getType(uri);
        }

        String ext = getExtension(name);
        boolean extSupported = SUPPORTED_EXTS.contains(ext);
        boolean mimeSupported = mimeType != null && SUPPORTED_MIMES.contains(mimeType.toLowerCase(Locale.US));

        // Reject unsupported file types (e.g. .pdf, .docx, images) or unknown octet-streams without a supported ext
        if (!extSupported && (!mimeSupported || !ext.isEmpty())) {
            emitFilePayload(buildUnsupportedPayload(name, mimeType));
            return;
        }

        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) {
                emitFilePayload(buildUnsupportedPayload(name, mimeType));
                return;
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int total = 0;
            int read;
            while ((read = in.read(buf)) != -1) {
                total += read;
                if (total > MAX_IMPORT_BYTES) {
                    emitFilePayload(buildUnsupportedPayload(name, "file_too_large"));
                    return;
                }
                out.write(buf, 0, read);
            }
            String text = new String(out.toByteArray(), StandardCharsets.UTF_8);
            emitFilePayload(buildSupportedPayload(name, mimeType != null ? mimeType : "text/plain", text));
        } catch (Exception e) {
            emitFilePayload(buildUnsupportedPayload(name, mimeType));
        }
    }

    private String resolveDisplayName(Uri uri) {
        String name = null;
        if ("content".equals(uri.getScheme())) {
            try (Cursor cursor = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                if (cursor != null && cursor.moveToFirst()) {
                    int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                    if (idx >= 0) name = cursor.getString(idx);
                }
            } catch (Exception ignored) {
            }
        }
        if (name == null || name.trim().isEmpty()) {
            name = uri.getLastPathSegment();
        }
        return (name != null && !name.trim().isEmpty()) ? name : "Imported note.txt";
    }

    private static String getExtension(String filename) {
        int dot = filename.lastIndexOf('.');
        if (dot < 0 || dot == filename.length() - 1) return "";
        return filename.substring(dot + 1).toLowerCase(Locale.US);
    }

    private static String buildSupportedPayload(String name, String mimeType, String content) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("unsupported", false);
            obj.put("name", name);
            obj.put("mimeType", mimeType);
            obj.put("content", content);
            return obj.toString();
        } catch (Exception e) {
            return null;
        }
    }

    private static String buildUnsupportedPayload(String name, String mimeType) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("unsupported", true);
            obj.put("name", name);
            obj.put("mimeType", mimeType != null ? mimeType : "");
            return obj.toString();
        } catch (Exception e) {
            return null;
        }
    }

    private void emitFilePayload(String jsonPayload) {
        if (jsonPayload == null) return;
        pendingOpenFileJson = jsonPayload;
        if (this.bridge != null) {
            String js = "window.dispatchEvent(new CustomEvent('notesify:android-open-file', { detail: " + jsonPayload + " }));";
            this.bridge.eval(js, value -> {});
        }
    }
}
