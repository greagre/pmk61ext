package com.greagre.mk61ext;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentValues;
import android.content.DialogInterface;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.view.ViewGroup;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.Charset;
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
 *
 * Изменение 01.12.2026 (версия 4 APK) — внешняя память:
 *  • WebChromeClient.onShowFileChooser — кнопка «Импорт» открывает выбор файла.
 *    Без него клик по <input type="file"> в WebView молчит.
 *  • Мост window.MKAndroid.saveText(name, text) — запись файла программы
 *    в «Загрузки». Нужен потому, что a.download + blob: в WebView не работают:
 *    без setDownloadListener ссылка просто игнорируется.
 *  • onJsAlert / onJsConfirm / onJsPrompt — без WebChromeClient они молча
 *    возвращали false, и подтверждения в интерфейсе не срабатывали.
 *  • setDownloadListener — ссылки http/https открываются в браузере.
 */
public class MainActivity extends Activity {

    /** true — новый адрес (https), false — старое поведение (file://). */
    private static final boolean USE_HTTPS_ASSETS = true;

    private static final String HOST = "appassets.androidplatform.net";
    private static final String ASSET_PATH = "/assets/";
    private static final String START_URL = "https://" + HOST + ASSET_PATH + "index.html";
    private static final String OLD_URL = "file:///android_asset/index.html";

    /** Код запроса выбора файла: им же отвечает onActivityResult. */
    private static final int REQ_FILE = 1001;

    private WebView web;

    /** Сюда WebView кладёт «куда вернуть выбранный файл». */
    private ValueCallback<Uri[]> filePathCallback;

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

        // Мост в Java: window.MKAndroid.saveText('имя.json', 'текст').
        // Нужен ДО loadUrl, иначе страница его не увидит.
        web.addJavascriptInterface(new Bridge(), "MKAndroid");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetResponse(request.getUrl());
            }
        });

        web.setWebChromeClient(new WebChromeClient() {

            /** Выбор файла из <input type="file"> — кнопка «Импорт». */
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                // Прошлый запрос не должен остаться без ответа, иначе WebView
                // перестанет открывать выбор файла до перезапуска.
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                    filePathCallback = null;
                }
                filePathCallback = callback;

                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");

                try {
                    startActivityForResult(
                            Intent.createChooser(intent, "Выбери файл программы"), REQ_FILE);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    toast("Не нашёл приложение для выбора файла");
                    return false;
                }
            }

            @Override
            public boolean onJsAlert(WebView view, String url, String message,
                                     final JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setPositiveButton("ОК", new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface d, int w) {
                                result.confirm();
                            }
                        })
                        .setOnCancelListener(new DialogInterface.OnCancelListener() {
                            @Override
                            public void onCancel(DialogInterface d) {
                                result.cancel();
                            }
                        })
                        .show();
                return true;
            }

            @Override
            public boolean onJsConfirm(WebView view, String url, String message,
                                       final JsResult result) {
                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setPositiveButton("Да", new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface d, int w) {
                                result.confirm();
                            }
                        })
                        .setNegativeButton("Отмена", new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface d, int w) {
                                result.cancel();
                            }
                        })
                        .setOnCancelListener(new DialogInterface.OnCancelListener() {
                            @Override
                            public void onCancel(DialogInterface d) {
                                result.cancel();
                            }
                        })
                        .show();
                return true;
            }

            @Override
            public boolean onJsPrompt(WebView view, String url, String message,
                                      String defaultValue, final JsPromptResult result) {
                final EditText input = new EditText(MainActivity.this);
                input.setText(defaultValue == null ? "" : defaultValue);
                input.setSelection(input.getText().length());

                new AlertDialog.Builder(MainActivity.this)
                        .setMessage(message)
                        .setView(input)
                        .setPositiveButton("ОК", new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface d, int w) {
                                result.confirm(input.getText().toString());
                            }
                        })
                        .setNegativeButton("Отмена", new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface d, int w) {
                                result.cancel();
                            }
                        })
                        .setOnCancelListener(new DialogInterface.OnCancelListener() {
                            @Override
                            public void onCancel(DialogInterface d) {
                                result.cancel();
                            }
                        })
                        .show();
                return true;
            }
        });

        // Ссылки на скачивание из сети — в браузер. Файлы программ сюда
        // не попадают: их пишет мост MKAndroid.saveText напрямую.
        web.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent,
                                        String contentDisposition, String mimeType,
                                        long contentLength) {
                if (url == null) return;
                if (url.startsWith("http://") || url.startsWith("https://")) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                    } catch (Exception e) {
                        toast("Браузер не открылся");
                    }
                }
            }
        });

        web.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        web.loadUrl(USE_HTTPS_ASSETS ? START_URL : OLD_URL);
        setContentView(web);
    }

    /* ================= выбор файла ================= */

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            if (filePathCallback == null) return;

            Uri[] uris = null;
            if (resultCode == Activity.RESULT_OK && data != null) {
                String one = data.getDataString();
                if (one != null) {
                    uris = new Uri[]{ Uri.parse(one) };
                } else if (data.getClipData() != null) {
                    int n = data.getClipData().getItemCount();
                    uris = new Uri[n];
                    for (int i = 0; i < n; i++) {
                        uris[i] = data.getClipData().getItemAt(i).getUri();
                    }
                }
            }

            // Пустой ответ обязателен: без него WebView ждёт файл вечно.
            filePathCallback.onReceiveValue(uris);
            filePathCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    /* ================= запись файла в «Загрузки» ================= */

    /**
     * Мост для страницы. Вызывается как window.MKAndroid.saveText('имя', 'текст').
     * Возвращает true, если файл записан.
     */
    public class Bridge {

        @JavascriptInterface
        public boolean saveText(String name, String text) {
            try {
                return writeDownload(safeName(name), text == null ? "" : text);
            } catch (Exception e) {
                return false;
            }
        }

        /** Пробная функция: страница по ней понимает, что мост жив. */
        @JavascriptInterface
        public boolean canSave() {
            return true;
        }
    }

    /**
     * Пишет текст в общую папку «Загрузки».
     * Android 10 и новее — через MediaStore (разрешения не нужны).
     * Более старые — в личную папку приложения Downloads, тоже без разрешений:
     * так одинаково работает на всех версиях и ничего не просит у пользователя.
     */
    private boolean writeDownload(String name, String text) {
        byte[] bytes = text.getBytes(Charset.forName("UTF-8"));

        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues cv = new ContentValues();
            cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            cv.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
            cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            cv.put(MediaStore.MediaColumns.IS_PENDING, 1);

            Uri item = null;
            try {
                item = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                if (item == null) return false;

                OutputStream out = getContentResolver().openOutputStream(item);
                if (out == null) return false;
                out.write(bytes);
                out.flush();
                out.close();

                cv.clear();
                cv.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContentResolver().update(item, cv, null, null);
                return true;
            } catch (Exception e) {
                if (item != null) {
                    try {
                        getContentResolver().delete(item, null, null);
                    } catch (Exception ignored) {
                    }
                }
                return false;
            }
        }

        File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null) dir = getFilesDir();
        if (dir != null && !dir.exists()) dir.mkdirs();

        try {
            File f = new File(dir, name);
            FileOutputStream fo = new FileOutputStream(f);
            fo.write(bytes);
            fo.flush();
            fo.close();
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    /** Имя без слэшей и служебных символов, чтобы файл точно создался. */
    private static String safeName(String name) {
        String n = (name == null) ? "" : name.trim();
        if (n.isEmpty()) return "mk61-programs.json";

        StringBuilder b = new StringBuilder();
        for (int i = 0; i < n.length(); i++) {
            char c = n.charAt(i);
            boolean ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')
                    || (c >= '0' && c <= '9') || c == '.' || c == '-' || c == '_'
                    || c == ' ' || c == '(' || c == ')';
            b.append(ok ? c : '_');
        }
        String out = b.toString().trim();
        if (out.isEmpty()) out = "mk61-programs.json";
        if (out.length() > 120) out = out.substring(0, 120);
        return out;
    }

    private void toast(String text) {
        try {
            Toast.makeText(this, text, Toast.LENGTH_LONG).show();
        } catch (Exception ignored) {
        }
    }

    /* ================= отдача assets ================= */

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
