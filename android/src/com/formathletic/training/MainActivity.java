package com.formathletic.training;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

/** Shows the live FORM site full screen. All features and sign-in come from the site itself. */
public class MainActivity extends Activity {
    private static final String HOST = "ramez961.github.io";
    private static final String PATH = "/Training-Schedule/";
    private static final String HOME = "https://" + HOST + PATH;
    private static final int PICK_PHOTO = 1;
    private static final int TAKE_PHOTO = 2;

    private WebView web;
    private View offline;
    private boolean failed;
    private ValueCallback<Uri[]> photoResult;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        CameraFile.file(this).delete();

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.paper));
        web = new WebView(this);
        offline = offlineView();
        offline.setVisibility(View.GONE);
        root.addView(web);
        root.addView(offline);
        // Newer Android draws apps behind the status bar, navigation bar and keyboard: keep clear of them.
        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true); // Needed to read a chosen photo.
        web.setBackgroundColor(getColor(R.color.paper));
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Photos());
        web.loadUrl(HOME);
    }

    private static boolean isOurs(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost())
                && uri.getPath() != null && uri.getPath().startsWith(PATH);
    }

    private void open(Intent intent, int request) {
        try {
            startActivityForResult(intent, request);
        } catch (ActivityNotFoundException | SecurityException error) {
            Toast.makeText(this, R.string.no_app, Toast.LENGTH_LONG).show();
            if (request > 0) finishPhoto(null);
        }
    }

    private void finishPhoto(Uri[] photos) {
        if (photoResult != null) photoResult.onReceiveValue(photos);
        photoResult = null;
    }

    private class Pages extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (!request.isForMainFrame() || isOurs(uri)) return false;
            // Other websites open in the phone's browser, only when the person tapped a link.
            String scheme = uri.getScheme();
            if (request.hasGesture() && ("https".equals(scheme) || "http".equals(scheme)
                    || "mailto".equals(scheme) || "tel".equals(scheme))) {
                open(new Intent(Intent.ACTION_VIEW, uri), -1);
            }
            return true;
        }

        @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) failed = true;
        }

        @Override public void onPageFinished(WebView view, String url) {
            offline.setVisibility(failed ? View.VISIBLE : View.GONE);
            web.setVisibility(failed ? View.INVISIBLE : View.VISIBLE);
        }

        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            recreate();
            return true;
        }
    }

    private class Photos extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result, FileChooserParams params) {
            finishPhoto(null);
            photoResult = result;
            if (params.isCaptureEnabled()) {
                CameraFile.file(MainActivity.this).delete();
                Uri target = CameraFile.uri(MainActivity.this);
                Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, target);
                camera.setClipData(ClipData.newRawUri("", target));
                camera.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                open(camera, TAKE_PHOTO);
            } else {
                open(params.createIntent(), PICK_PHOTO);
            }
            return true;
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK_PHOTO) {
            finishPhoto(WebChromeClient.FileChooserParams.parseResult(result, data));
        } else if (request == TAKE_PHOTO) {
            boolean taken = result == RESULT_OK && CameraFile.file(this).length() > 0;
            finishPhoto(taken ? new Uri[] { CameraFile.uri(this) } : null);
        }
    }

    private View offlineView() {
        int gap = Math.round(24 * getResources().getDisplayMetrics().density);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setPadding(gap, gap, gap, gap);
        TextView title = new TextView(this);
        title.setText(R.string.offline_title);
        title.setTextSize(24);
        title.setTextColor(getColor(R.color.ink));
        TextView text = new TextView(this);
        text.setText(R.string.offline_text);
        text.setTextSize(16);
        text.setGravity(Gravity.CENTER);
        text.setPadding(0, gap / 3, 0, gap);
        Button retry = new Button(this);
        retry.setText(R.string.retry);
        retry.setOnClickListener(view -> {
            failed = false;
            web.reload();
        });
        LinearLayout.LayoutParams wrap = new LinearLayout.LayoutParams(-2, -2);
        box.addView(title, wrap);
        box.addView(text, new LinearLayout.LayoutParams(-2, -2));
        box.addView(retry, new LinearLayout.LayoutParams(-2, -2));
        return box;
    }

    @Override public void onBackPressed() {
        if (web.canGoBack() && !failed) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override protected void onDestroy() {
        finishPhoto(null);
        web.destroy();
        super.onDestroy();
    }
}
