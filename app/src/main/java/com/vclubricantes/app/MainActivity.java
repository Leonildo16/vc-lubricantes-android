package com.vclubricantes.app;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final int PICK_FILE = 104;
    private static final String HOME = "https://appassets.androidplatform.net/assets/index.html";
    private WebView web;
    private ValueCallback<Uri[]> pendingFile;
    private String pendingPlate;
    private boolean pageReady;
    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        setContentView(web);
        if (Build.VERSION.SDK_INT >= 35) {
            web.setOnApplyWindowInsetsListener((v, w) -> {
                android.graphics.Insets i = w.getInsets(android.view.WindowInsets.Type.systemBars() |
                        android.view.WindowInsets.Type.displayCutout() | android.view.WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return w;
            });
        }
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        final WebViewAssetLoader local = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return local.shouldInterceptRequest(request.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return true;
                Uri uri = request.getUrl();
                String scheme = uri.getScheme();
                if (request.hasGesture() && ("https".equals(scheme) || "tel".equals(scheme))) {
                    try {
                        startActivity(new Intent("tel".equals(scheme) ? Intent.ACTION_DIAL : Intent.ACTION_VIEW, uri));
                    } catch (android.content.ActivityNotFoundException e) {
                        toast("No hay una aplicación para abrir este enlace.");
                    }
                }
                return true;
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (HOME.equals(url)) { pageReady = true; deliverPlate(); }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result, FileChooserParams params) {
                if (pendingFile != null) pendingFile.onReceiveValue(null);
                pendingFile = result;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                // Some Android document providers classify older Excel exports as generic binary files.
                try { startActivityForResult(pick, PICK_FILE); }
                catch (android.content.ActivityNotFoundException error) {
                    pendingFile.onReceiveValue(null); pendingFile = null;
                    toast("No se encontró un selector de archivos.");
                }
                return true;
            }
        });
        web.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");
        readIntent(getIntent());
        web.loadUrl(HOME);
    }

    @Override protected void onActivityResult(int request, int code, Intent data) {
        super.onActivityResult(request, code, data);
        if (request != PICK_FILE || pendingFile == null) return;
        Uri selected = code == RESULT_OK && data != null ? data.getData() : null;
        pendingFile.onReceiveValue(selected != null && "content".equals(selected.getScheme()) ? new Uri[]{selected} : null);
        pendingFile = null;
    }
    @Override protected void onNewIntent(Intent intent) { super.onNewIntent(intent); setIntent(intent); readIntent(intent); deliverPlate(); }
    private void readIntent(Intent intent) {
        Uri uri = intent.getData();
        if (uri == null || !"vclubricantes".equals(uri.getScheme()) || !"historial".equals(uri.getHost())) return;
        String plate = uri.getLastPathSegment();
        if (plate != null && plate.matches("[A-Z][A-Z0-9]{2}-[0-9]{3}")) pendingPlate = plate;
    }
    private void deliverPlate() {
        if (!pageReady || pendingPlate == null) return;
        web.evaluateJavascript("window.openVehicle && window.openVehicle("+JSONObject.quote(pendingPlate)+")", null);
        pendingPlate = null;
    }
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.vcBack && window.vcBack()", value -> {if (!"true".equals(value)) finish();});
    }
    private void toast(String text) {
        runOnUiThread(() -> android.widget.Toast.makeText(this, text, android.widget.Toast.LENGTH_LONG).show());
    }
    @Override protected void onDestroy() {
        if (pendingFile != null) { pendingFile.onReceiveValue(null); pendingFile = null; }
        web.removeJavascriptInterface("AndroidBridge"); web.destroy(); io.shutdown(); super.onDestroy();
    }
    private void result(String id, boolean ok, String text) {
        runOnUiThread(() -> { if (!isFinishing() && !isDestroyed())
            web.evaluateJavascript("window.nativeFileResult("+JSONObject.quote(id)+","+ok+","+JSONObject.quote(text)+")", null);
        });
    }
    private static String safeName(String value) {
        if (value == null || !value.matches("[a-zA-Z0-9_-][a-zA-Z0-9._-]{0,126}")) throw new IllegalArgumentException();
        return value;
    }
    public final class AndroidBridge {
        @JavascriptInterface public void setTheme(boolean light) {
            runOnUiThread(() -> {
                int color = Color.parseColor(light ? "#FFFEFA" : "#081219");
                getWindow().setStatusBarColor(color); getWindow().setNavigationBarColor(color);
                getWindow().getDecorView().setBackgroundColor(color);
                getWindow().getDecorView().setSystemUiVisibility(light ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
            });
        }
        @JavascriptInterface public void printCard() {
            runOnUiThread(() -> {
                PrintManager manager = (PrintManager)getSystemService(Context.PRINT_SERVICE);
                if (manager != null) manager.print("VC Taller - Tarjeta",web.createPrintDocumentAdapter("Tarjeta de mantenimiento"), null);
            });
        }
        @JavascriptInterface public void saveFile(String id, String name, String type, String data) {
            io.execute(() -> {
                Uri uri = null;
                try {
                    if (!("image/png".equals(type) || "application/json".equals(type) ||
                          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet".equals(type))) throw new IllegalArgumentException();
                    byte[] bytes = Base64.decode(data, Base64.DEFAULT);
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, safeName(name));
                    values.put(MediaStore.Downloads.MIME_TYPE, type);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/VC Lubricantes");
                    values.put(MediaStore.Downloads.IS_PENDING, 1);
                    uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) throw new java.io.IOException();
                    try (OutputStream stream = getContentResolver().openOutputStream(uri)) {
                        if (stream == null) throw new java.io.IOException(); stream.write(bytes);
                    }
                    values.clear(); values.put(MediaStore.Downloads.IS_PENDING, 0);
                    if (getContentResolver().update(uri, values, null, null) != 1) throw new java.io.IOException();
                    result(id,true,"Guardado en Descargas/VC Lubricantes.");
                } catch (Exception e) {
                    if (uri != null) getContentResolver().delete(uri,null,null);
                    result(id,false,"No se pudo guardar el archivo en Descargas.");
                }
            });
        }
        @JavascriptInterface public void shareCard(String id, String name, String data, String summary) {
            io.execute(() -> {
                try {
                    File dir = new File(getCacheDir(), "shared");
                    if (!dir.isDirectory() && !dir.mkdirs()) throw new java.io.IOException();
                    File target = new File(dir, safeName(name));
                    try (FileOutputStream out = new FileOutputStream(target)) {out.write(Base64.decode(data,Base64.DEFAULT));}
                    Uri uri = FileProvider.getUriForFile(MainActivity.this,getPackageName()+".fileprovider",target);
                    Intent send = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM,uri)
                            .putExtra(Intent.EXTRA_TEXT,summary).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    send.setClipData(ClipData.newRawUri("Tarjeta",uri));
                    runOnUiThread(() -> {
                        try {startActivity(Intent.createChooser(send,"Compartir tarjeta"));result(id,true,"Selector de aplicaciones abierto.");}
                        catch (Exception e) {result(id,false,"No se pudo abrir el selector para compartir.");}
                    });
                } catch (Exception e) {result(id,false,"No se pudo preparar la tarjeta.");}
            });
        }
    }
}

