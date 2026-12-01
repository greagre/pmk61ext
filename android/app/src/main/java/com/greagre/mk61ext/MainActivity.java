package com.greagre.mk61ext;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Тонкая обёртка: весь калькулятор — статика в assets/index.html.
 * Ничего своего не рисуем и в логику не лезем.
 *
 * Изменение 01.12.2026: страница грузится не с file://, а по адресу
 * https://appassets.androidplatform.net/assets/index.html, содержимое отдаём
 * сами из assets. Причина: у file:// нет постоянного origin, и WebView отказывал
 * в записи localStorage — не сохранялась библиотека программ.
 *
 * ОТКАТ: поставить USE_HTTPS_ASSETS = false — приложение вернётся к прежнему
 * поведению (file:///android_asset/index.html) без других правок.
 */
public class MainActivity extends Activity {

    /** true — новый адрес (https), false — старое поведение (file://). */
    private static final boolean USE_HTTPS_ASSETS = true;

    private static final String HOST = "appassets.androidplatform.net";
    private static final String ASSET_PATH = "/assets/";
    private static final String START_URL = "https://" + HOST + ASSET_PATH + "index.html";
    private static final String OLD_URL = "file:///android_asset/index.html";

    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        WebSettings s = web.getSettings();

        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // localStorage: сохранённые программы
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setTextZoom(100);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetResponse(request.getUrl());
            }
        });

        web.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        web.loadUrl(USE_HTTPS_ASSETS ? START_URL : OLD_URL);
        setContentView(web);
    }

    /**
     * Отдаёт файл из assets вместо похода в сеть. Благодаря этому страница живёт
     * на постоянном адресе https://appassets.androidplatform.net/assets/ —
     * у такого адреса нормально работает localStorage.
     */
    private WebResourceResponse assetResponse(Uri url) {
        if (!USE_HTTPS_ASSETS || url == null) return null;
        if (!HOST.equals(url.getHost())) return null;

        String path = url.getPath();
        if (path == null || !path.startsWith(ASSET_PATH)) return notFound();

        String name = path.substring(ASSET_PATH.length());
        if (name.isEmpty()) name = "index.html";

        try {
            InputStream in = getAssets().open(name);
            String mime = mimeOf(name);
            return new WebResourceResponse(mime, encodingOf(mime), in);
        } catch (IOException e) {
            return notFound();
        }
    }

    /** Пустой ответ 404: без него WebView полез бы в сеть и ждал ответа. */
    private static WebResourceResponse notFound() {
        Map<String, String> headers = new HashMap<>();
        headers.put("Content-Type", "text/plain");
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                headers, new ByteArrayInputStream(new byte[0]));
    }

    private static String mimeOf(String name) {
        String n = name.toLowerCase();
        if (n.endsWith(".html") || n.endsWith(".htm")) return "text/html";
        if (n.endsWith(".js") || n.endsWith(".mjs")) return "application/javascript";
        if (n.endsWith(".css")) return "text/css";
        if (n.endsWith(".json")) return "application/json";
        if (n.endsWith(".svg")) return "image/svg+xml";
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
        if (n.endsWith(".gif")) return "image/gif";
        if (n.endsWith(".webp")) return "image/webp";
        if (n.endsWith(".ico")) return "image/x-icon";
        if (n.endsWith(".woff")) return "font/woff";
        if (n.endsWith(".woff2")) return "font/woff2";
        if (n.endsWith(".ttf")) return "font/ttf";
        if (n.endsWith(".mp3")) return "audio/mpeg";
        if (n.endsWith(".wav")) return "audio/wav";
        if (n.endsWith(".txt") || n.endsWith(".md")) return "text/plain";
        return "application/octet-stream";
    }

    private static String encodingOf(String mime) {
        if (mime.startsWith("text/")
                || "application/javascript".equals(mime)
                || "application/json".equals(mime)
                || "image/svg+xml".equals(mime)) {
            return "utf-8";
        }
        return null; // бинарные файлы — без кодировки
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            // loadUrl("about:blank") убран: он мешал WebView дописать localStorage на диск.
            web.onPause();
            web.removeAllViews();
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
