package io.github.personufuk.step;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.util.Log;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Görüntüleyicinin sayfasını uygulamanın içinden açar ve telefonla konuşturur.
 * Sayfa tarafı: uygulama.js. Bütün dosyalar paketin içindedir, internet izni yoktur.
 */
public final class MainActivity extends Activity {
    private static final String TAG = "STEP", HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/";
    private static final int PICK = 1, SAVE = 2, OLDEST_WEBVIEW = 100;

    private FrameLayout root;
    private WebView web;
    private ValueCallback<Uri[]> picking;
    private File saving; // “Telefona kaydet” için yer seçilirken bekleyen dosya
    private final Map<String, Uri> arrived = new ConcurrentHashMap<>();
    private final JSONArray waiting = new JSONArray(); // sayfa hazır olmadan gelen dosyalar
    private boolean pageReady, died;
    private int nextId;
    private final List<Long> deaths = new ArrayList<>();
    private volatile String edges = "0px,0px,0px,0px"; // üst, sağ, alt, sol

    /* ---------- açılış ---------- */
    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        if (saved != null && saved.getString("saving") != null) saving = new File(saved.getString("saving"));
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.zemin));
        setContentView(root);
        fullWidth();
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
        clearOld();
        take(getIntent());
        start();
    }

    private void start() {
        root.removeAllViews();
        try {
            web = new WebView(this);
        } catch (RuntimeException e) { // telefonda WebView yok ya da o an güncelleniyor
            Log.w(TAG, e);
            web = null;
        }
        if (web == null || version(web.getSettings().getUserAgentString()) < OLDEST_WEBVIEW) {
            if (web != null) web.destroy();
            web = null;
            message(R.string.old_title, R.string.old_text, R.string.old_button, v -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.webview"))); }
                catch (ActivityNotFoundException e) { visit("https://play.google.com/store/apps/details?id=com.google.android.webview"); }
            });
            return;
        }
        web.setBackgroundColor(getColor(R.color.zemin));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setGeolocationEnabled(false);
        s.setSupportZoom(false);
        zoomText();
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Files());
        web.addJavascriptInterface(new Bridge(), "Android");
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        pageReady = false;
        web.loadUrl(HOME);
        root.requestApplyInsets();
    }

    static int version(String agent) {
        Matcher m = Pattern.compile("Chrome/(\\d+)").matcher(String.valueOf(agent));
        return m.find() ? Integer.parseInt(m.group(1)) : 0;
    }

    /** Büyük yazı ayarı, düğmelerdeki yazılar taşmayacak kadar uygulanır: dar ekranda az, genişte en çok %130. */
    private void zoomText() {
        if (web == null) return;
        Configuration c = getResources().getConfiguration();
        float most = Math.max(1f, Math.min(1.3f, c.smallestScreenWidthDp / 330f));
        web.getSettings().setTextZoom(Math.round(100 * Math.max(0.85f, Math.min(most, c.fontScale))));
    }

    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        zoomText();
        root.requestApplyInsets();
    }

    private void message(int title, int text, int button, View.OnClickListener action) {
        float d = getResources().getDisplayMetrics().density;
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        int pad = Math.round(28 * d);
        box.setPadding(pad, pad * 2, pad, pad * 2);
        TextView head = new TextView(this), body = new TextView(this);
        head.setText(title); head.setTextSize(22); head.setGravity(Gravity.CENTER); head.setTextColor(getColor(R.color.yazi));
        body.setText(text); body.setTextSize(16); body.setGravity(Gravity.CENTER); body.setTextColor(getColor(R.color.yazi)); body.setPadding(0, pad / 2, 0, pad / 2);
        Button go = new Button(this);
        go.setText(button); go.setAllCaps(false); go.setOnClickListener(action);
        box.addView(head); box.addView(body); box.addView(go, new LinearLayout.LayoutParams(-2, -2));
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.addView(box);
        root.addView(scroll);
    }

    /* ---------- ekrana yerleşme ---------- */
    /** Sayfa ekranın tamamını kaplar; çentik ve sistem çubuklarının yerini sayfaya bildirir, klavye açılınca kısalır. */
    @SuppressWarnings("deprecation")
    private void fullWidth() {
        Window w = getWindow();
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        if (Build.VERSION.SDK_INT >= 27) w.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 29) { w.setNavigationBarContrastEnforced(false); w.setStatusBarContrastEnforced(false); }
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            w.getDecorView().getWindowInsetsController().setSystemBarsAppearance(night ? 0 : light, light);
        } else {
            int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN;
            if (Build.VERSION.SDK_INT >= 27) flags |= View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION; // daha eskide alt çubuk siyah kalır
            if (!night) flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (Build.VERSION.SDK_INT >= 27 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
            w.getDecorView().setSystemUiVisibility(flags);
        }
        root.setOnApplyWindowInsetsListener((v, in) -> {
            int top, right, bottom, left, keyboard;
            if (Build.VERSION.SDK_INT >= 30) {
                Insets bars = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                top = bars.top; right = bars.right; bottom = bars.bottom; left = bars.left;
                keyboard = in.isVisible(WindowInsets.Type.ime()) ? in.getInsets(WindowInsets.Type.ime()).bottom : 0;
            } else {
                top = in.getSystemWindowInsetTop(); right = in.getSystemWindowInsetRight(); bottom = in.getSystemWindowInsetBottom(); left = in.getSystemWindowInsetLeft();
                keyboard = bottom > in.getStableInsetBottom() + Math.round(80 * getResources().getDisplayMetrics().density) ? bottom : 0;
                DisplayCutout cut = Build.VERSION.SDK_INT >= 28 ? in.getDisplayCutout() : null;
                if (cut != null) { top = Math.max(top, cut.getSafeInsetTop()); right = Math.max(right, cut.getSafeInsetRight()); bottom = Math.max(bottom, cut.getSafeInsetBottom()); left = Math.max(left, cut.getSafeInsetLeft()); }
            }
            v.setPadding(0, 0, 0, keyboard);
            if (web == null) { v.setPadding(left, top, right, Math.max(bottom, keyboard)); return in; }
            float d = getResources().getDisplayMetrics().density;
            edges = String.format(Locale.ROOT, "%.2fpx,%.2fpx,%.2fpx,%.2fpx", top / d, right / d, (keyboard > 0 ? 0 : bottom) / d, left / d);
            showEdges();
            // WebView aynı boşlukları bir kez daha eklemesin.
            return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : in.consumeSystemWindowInsets();
        });
    }
    private void showEdges() {
        if (web == null) return;
        String[] e = edges.split(",");
        run("(s=>{s.setProperty('--st','" + e[0] + "');s.setProperty('--sr','" + e[1] + "');s.setProperty('--sb','" + e[2] + "');s.setProperty('--sl','" + e[3] + "')})(document.documentElement.style)");
    }
    private void run(String js) { if (web != null) web.evaluateJavascript(js, null); }

    /* ---------- geri tuşu ---------- */
    /** Önce sayfada açık olan paneli kapatır; kapatacak bir şey yoksa uygulama arka plana geçer, model açık kalır. */
    private void back() {
        if (web == null || !pageReady) { moveTaskToBack(true); return; }
        web.evaluateJavascript("uygulama.geri()", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { back(); }

    /* ---------- dosya alma ---------- */
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        take(intent);
        deliver();
    }

    @SuppressWarnings("deprecation")
    private void take(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        List<Uri> uris = new ArrayList<>();
        try {
            if (Intent.ACTION_VIEW.equals(i.getAction())) uris.add(i.getData());
            else if (Intent.ACTION_SEND.equals(i.getAction())) uris.add((Uri) i.getParcelableExtra(Intent.EXTRA_STREAM));
            else if (Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())) { List<Uri> all = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (all != null) uris.addAll(all); }
        } catch (RuntimeException e) { Log.w(TAG, e); } // bozuk istek uygulamayı kapatmasın
        for (Uri u : uris) add(u);
    }

    private void add(Uri u) {
        // Yalnız başka uygulamaların açtığı içerik; uygulamanın kendi dosyaları dışarıdan istenemez.
        if (u == null || !"content".equals(u.getScheme()) || String.valueOf(u.getAuthority()).startsWith(getPackageName())) return;
        String id = String.valueOf(++nextId);
        arrived.put(id, u);
        try { waiting.put(new JSONObject().put("id", id).put("name", nameOf(u))); } catch (JSONException e) { Log.w(TAG, e); }
    }

    private String nameOf(Uri u) {
        try (Cursor c = getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (RuntimeException e) { Log.w(TAG, e); }
        String last = u.getLastPathSegment();
        return last == null ? "model.stp" : last.substring(last.lastIndexOf('/') + 1);
    }

    private JSONArray handOver() {
        JSONArray out = new JSONArray();
        while (waiting.length() > 0) out.put(waiting.remove(0));
        return out;
    }
    private void deliver() { if (pageReady && waiting.length() > 0) run("uygulama.gelen(" + handOver() + ")"); }

    private final class Files extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
            if (picking != null) picking.onReceiveValue(null);
            picking = done;
            // STEP'in Android'de tanımlı bir türü yok; süzülürse dosya listede soluk kalır. Bu yüzden bütün dosyalar gösterilir.
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            try { startActivityForResult(i, PICK); }
            catch (ActivityNotFoundException e) {
                try { startActivityForResult(Intent.createChooser(i.setAction(Intent.ACTION_GET_CONTENT), null), PICK); }
                catch (ActivityNotFoundException none) { picking = null; return false; }
            }
            return true;
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK) {
            List<Uri> uris = new ArrayList<>();
            if (result == RESULT_OK && data != null) {
                ClipData clip = data.getClipData();
                if (clip != null) for (int i = 0; i < clip.getItemCount(); i++) uris.add(clip.getItemAt(i).getUri());
                else if (data.getData() != null) uris.add(data.getData());
            }
            if (picking != null) {
                picking.onReceiveValue(uris.isEmpty() ? null : uris.toArray(new Uri[0]));
                picking = null;
            } else { // dosya seçilirken Android uygulamayı kapatmış: dosya gelen dosya gibi açılır
                for (Uri u : uris) add(u);
                deliver();
            }
        }
        if (request == SAVE) {
            File f = saving;
            saving = null;
            if (result == RESULT_OK && data != null && data.getData() != null && f != null) save(f, data.getData());
        }
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (saving != null) out.putString("saving", saving.getPath());
    }

    /* ---------- dosya verme ---------- */
    private void clearOld() { // önceki açılışlardan kalan kopyalar
        File[] old = SharedFiles.folder(this).listFiles();
        long limit = System.currentTimeMillis() - 24 * 3600_000L;
        if (old != null) for (File f : old) if (f.lastModified() < limit && !f.equals(saving)) f.delete();
    }

    private void save(File f, Uri to) {
        new Thread(() -> {
            boolean ok = false;
            try (InputStream in = new FileInputStream(f); OutputStream out = getContentResolver().openOutputStream(to, "wt")) {
                byte[] b = new byte[65536];
                for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
                ok = true;
            } catch (IOException | RuntimeException e) { Log.w(TAG, e); }
            String js = "uygulama.kaydedildi(" + ok + ")";
            runOnUiThread(() -> run(js));
        }).start();
    }

    private void give(String what, File f) {
        String type = SharedFiles.mime(f.getName());
        Uri u = SharedFiles.uri(this, f);
        try {
            if (what.equals("kaydet")) {
                saving = f;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, f.getName()), SAVE);
            } else if (what.equals("ac")) {
                startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(u, type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            } else {
                Intent i = new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, u).putExtra(Intent.EXTRA_SUBJECT, f.getName()).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(ClipData.newRawUri(f.getName(), u)); // izin ve önizleme bununla geçer
                startActivity(Intent.createChooser(i, null));
            }
        } catch (ActivityNotFoundException e) {
            saving = null;
            run("uygulama.acilamadi()");
        }
    }

    private void visit(String url) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
        catch (ActivityNotFoundException e) { Toast.makeText(this, url, Toast.LENGTH_LONG).show(); }
    }

    /** Sayfanın çağırdığı işler. Ayrı bir iş parçacığında çalışır. */
    private final class Bridge {
        private File part;

        @JavascriptInterface public int bellek() {
            ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
            ActivityManager a = getSystemService(ActivityManager.class);
            a.getMemoryInfo(m);
            return a.isLowRamDevice() ? 1024 : (int) (m.totalMem >> 20);
        }

        @JavascriptInterface public String basla() {
            JSONObject o = new JSONObject();
            java.util.concurrent.FutureTask<JSONObject> job = new java.util.concurrent.FutureTask<>(() -> {
                pageReady = true;
                showEdges();
                o.put("gelen", handOver()).put("oldu", died);
                died = false;
                return o;
            });
            runOnUiThread(job);
            try { return job.get().toString(); } catch (Exception e) { Log.w(TAG, e); return "{\"gelen\":[]}"; }
        }

        @JavascriptInterface public boolean parca(String base64, boolean first) {
            File dir = SharedFiles.folder(MainActivity.this);
            if (first) part = new File(dir, "." + System.nanoTime());
            if (part == null || !dir.isDirectory() && !dir.mkdirs()) return false;
            try (OutputStream out = new FileOutputStream(part, true)) { out.write(Base64.decode(base64, Base64.NO_WRAP)); return true; }
            catch (IOException | RuntimeException e) { Log.w(TAG, e); part.delete(); part = null; return false; }
        }

        @JavascriptInterface public void bitir(String what, String name, String type) {
            if (part == null) return;
            File f = new File(part.getParentFile(), name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]+", "-").replaceAll("^\\.+", ""));
            f.delete();
            boolean ok = part.renameTo(f);
            part = null;
            runOnUiThread(() -> { if (ok) give(what, f); else run("uygulama.kaydedildi(false)"); });
        }

        @JavascriptInterface public void bildir(String text) { runOnUiThread(() -> Toast.makeText(MainActivity.this, text, Toast.LENGTH_LONG).show()); }
        @JavascriptInterface public void baglanti(String url) { if (url.startsWith("https://")) runOnUiThread(() -> visit(url)); }
    }

    /* ---------- sayfanın dosyaları ---------- */
    private final class Pages extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if ("blob".equals(u.getScheme()) || "data".equals(u.getScheme())) return null;
            if (!HOST.equals(u.getHost())) return missing();
            String path = u.getPath();
            if (path == null || path.equals("/")) path = "/index.html";
            try {
                if (path.startsWith("/gelen/")) {
                    Uri file = arrived.get(path.substring(7));
                    InputStream in = file == null ? null : getContentResolver().openInputStream(file);
                    return in == null ? missing() : answer("application/octet-stream", in);
                }
                return answer(mime(path), getAssets().open("site" + path));
            } catch (IOException | RuntimeException e) { // dosya silinmiş ya da izin bitmiş olabilir
                Log.w(TAG, "açılamadı: " + path, e);
                return missing();
            }
        }
        private WebResourceResponse answer(String mime, InputStream in) {
            return new WebResourceResponse(mime, mime.startsWith("text/") ? "utf-8" : null, 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), in);
        }
        private WebResourceResponse missing() {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
        private String mime(String p) {
            if (p.endsWith(".html")) return "text/html";
            if (p.endsWith(".js")) return "text/javascript";
            if (p.endsWith(".wasm")) return "application/wasm";
            if (p.endsWith(".png")) return "image/png";
            if (p.endsWith(".css")) return "text/css";
            if (p.endsWith(".woff2")) return "font/woff2";
            if (p.endsWith(".webmanifest")) return "application/manifest+json";
            return "text/plain";
        }

        /** Uygulama kendi sayfasından ayrılmaz. */
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (HOME.equals(r.getUrl().toString())) return false;
            if ("https".equals(r.getUrl().getScheme()) && !HOST.equals(r.getUrl().getHost())) visit(r.getUrl().toString());
            return true;
        }
        @Override public void onPageCommitVisible(WebView v, String url) { showEdges(); }

        /** Bellek yetmeyince Android yalnız görüntü sürecini kapatır. Uygulama kapanmaz, sayfa yeniden açılır; yarım kalan büyük dosyayı tasi.js sürdürür. */
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            Log.w(TAG, "görüntü süreci kapandı, çökme: " + d.didCrash());
            if (v != web) return true;
            long now = System.currentTimeMillis();
            deaths.removeIf(t -> now - t > 120_000);
            deaths.add(now);
            root.removeView(web);
            web.destroy();
            web = null;
            pageReady = false;
            if (picking != null) picking = null;
            died = true;
            if (deaths.size() > 3) message(R.string.crash_title, R.string.crash_text, R.string.crash_button, b -> { deaths.clear(); start(); });
            else start();
            return true;
        }
    }

    @Override protected void onDestroy() {
        if (web != null) { root.removeView(web); web.destroy(); web = null; }
        super.onDestroy();
    }
}
