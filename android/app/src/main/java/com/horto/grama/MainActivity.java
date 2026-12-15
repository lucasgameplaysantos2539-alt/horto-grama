package com.horto.grama;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileOutputStream;

/**
 * Casca Android do app "Horto · Grama". O app web (pasta dist/) fica dentro do
 * APK e é servido em https://appassets.androidplatform.net/assets/ — assim ele
 * funciona como um site https normal. Os dados ficam salvos no próprio celular
 * (armazenamento do WebView), sem login e sem internet.
 */
public class MainActivity extends Activity {
    private static final String INICIO = "https://appassets.androidplatform.net/assets/index.html";
    private static final int ESCOLHER_ARQUIVO = 1001;
    private WebView web;
    private ValueCallback<Uri[]> arquivoCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(0xFF2E7D32);
        getWindow().setNavigationBarColor(0xFFF3F7F1);

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if ("appassets.androidplatform.net".equals(url.getHost())) return false;
                // Links externos (ex.: supabase.com) abrem no navegador.
                try { startActivity(new Intent(Intent.ACTION_VIEW, url)); } catch (Exception ignored) { }
                return true;
            }
        });
        // Permite escolher um arquivo (ex.: restaurar backup) com <input type="file">.
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (arquivoCallback != null) arquivoCallback.onReceiveValue(null);
                arquivoCallback = callback;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(Intent.createChooser(i, "Escolha o arquivo de backup"), ESCOLHER_ARQUIVO);
                } catch (ActivityNotFoundException e) {
                    arquivoCallback = null;
                    Toast.makeText(MainActivity.this, "Nenhum app para escolher arquivos.", Toast.LENGTH_LONG).show();
                    return false;
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Ponte(), "Android");
        setContentView(web);

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(INICIO);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == ESCOLHER_ARQUIVO) {
            if (arquivoCallback != null) {
                arquivoCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
                arquivoCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.onAndroidBack && window.onAndroidBack()", value -> {
            if (!"true".equals(value)) MainActivity.super.onBackPressed();
        });
    }

    /** Funções chamadas pelo JavaScript como window.Android.xxx(...) */
    class Ponte {
        @JavascriptInterface
        public void compartilharTexto(String titulo, String texto) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_SUBJECT, titulo);
                i.putExtra(Intent.EXTRA_TEXT, texto);
                startActivity(Intent.createChooser(i, titulo));
            });
        }

        /** Recebe um arquivo (PDF, Excel, JSON) em base64, abre ou compartilha. */
        @JavascriptInterface
        public void salvarArquivo(String nome, String base64, String mime) {
            runOnUiThread(() -> {
                try {
                    File dir = new File(getCacheDir(), "arquivos");
                    dir.mkdirs();
                    File f = new File(dir, nome.replaceAll("[^\\w.\\-]", "_"));
                    try (FileOutputStream out = new FileOutputStream(f)) {
                        out.write(Base64.decode(base64, Base64.DEFAULT));
                    }
                    Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);

                    Intent enviar = new Intent(Intent.ACTION_SEND);
                    enviar.setType(mime);
                    enviar.putExtra(Intent.EXTRA_STREAM, uri);
                    enviar.putExtra(Intent.EXTRA_SUBJECT, nome);
                    enviar.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                    Intent abrir = new Intent(Intent.ACTION_VIEW);
                    abrir.setDataAndType(uri, mime);
                    abrir.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                    // Mostra "abrir com" + "enviar/salvar" (WhatsApp, Drive, e-mail...) numa só lista.
                    Intent escolha = Intent.createChooser(enviar, "Abrir, salvar ou enviar " + nome);
                    escolha.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{abrir});
                    startActivity(escolha);
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "Nenhum app para abrir este arquivo.", Toast.LENGTH_LONG).show();
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Erro ao gerar arquivo: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }
    }
}
