package com.cricketscorecounter.mobile;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.PorterDuff;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.text.InputType;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.ScaleGestureDetector;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.pedro.common.ConnectChecker;
import com.pedro.encoder.input.gl.render.filters.object.SurfaceFilterRender;
import com.pedro.encoder.input.sources.audio.MicrophoneSource;
import com.pedro.encoder.input.sources.video.Camera2Source;
import com.pedro.library.generic.GenericStream;
import com.pedro.library.util.BitrateAdapter;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Locale;

/**
 * Go live from this phone: camera + score overlay → YouTube.
 *
 * The overlay is our own /overlay page (score bar, FOUR / SIX / WICKET, the
 * scorer's cards) in a transparent web view. It is painted into the video
 * several times a second, so the phone sends one finished picture, like OBS
 * does on a computer. The preview shows exactly what viewers get.
 */
public class LiveStreamActivity extends AppCompatActivity implements ConnectChecker, SurfaceHolder.Callback {
    static final String EXTRA_OVERLAY_URL = "overlayUrl";

    private static final int WIDTH = 1280;
    private static final int HEIGHT = 720;
    private static final int FPS = 30;
    private static final int VIDEO_BITRATE = 3_500_000;
    private static final int AUDIO_BITRATE = 128_000;
    private static final int SAMPLE_RATE = 44_100;
    /** The overlay is repainted about 15 times a second, less on slow phones. */
    private static final long OVERLAY_FRAME_MS = 66;
    private static final String YOUTUBE_SERVER = "rtmps://a.rtmps.youtube.com:443/live2/";
    /** YouTube accepts the connection first and drops a wrong key a moment later. */
    private static final long REFUSED_WITHIN_MS = 10_000;
    private static final int PERMISSIONS_REQUEST = 41;
    private static final String[] PERMISSIONS = { Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO };

    private static final int GREEN = 0xE60F2E25;
    private static final int RED = 0xFFD32F2F;
    private static final int ORANGE = 0xF2B45309;

    private enum State { IDLE, CONNECTING, LIVE, RECONNECTING }

    private final Handler main = new Handler(Looper.getMainLooper());
    private GenericStream stream;
    private Camera2Source camera;
    private MicrophoneSource microphone;
    private BitrateAdapter bitrateAdapter;
    private SurfaceFilterRender overlay;

    private SurfaceView preview;
    private WebView web;
    private TextView status;
    private TextView notice;
    /** Is the score coming through from the phone that is scoring? */
    private TextView scoreStatus;
    private Button liveButton;
    private Button muteButton;

    private State state = State.IDLE;
    private String endpoint = "";
    private long liveSince;
    private long kbps;
    private boolean started;
    private boolean surfaceReady;
    private boolean overlayFailed;
    /** Was live when the app went to the background: carries on when it's back. */
    private boolean resumeLive;
    private boolean askedPermissions;
    private PowerManager.OnThermalStatusChangedListener thermalListener;

    // ---- Screen ------------------------------------------------------------

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        String url = getIntent().getStringExtra(EXTRA_OVERLAY_URL);
        if (!LiveStreamPlugin.isOverlayUrl(url)) {
            finish();
            return;
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        buildLayout();
        hideSystemBars();
        web.loadUrl(url);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                confirmLeave();
            }
        });
        watchTemperature();
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void hideSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }

    @SuppressLint({ "SetJavaScriptEnabled", "ClickableViewAccessibility" })
    private void buildLayout() {
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        // Behind the controls and hidden from view by the preview: the page has
        // to be part of the window for its animations to run.
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setFocusable(false);
        web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setTextZoom(100);
        settings.setSupportZoom(false);
        // The keyboard and the system bars must not resize the page: the score
        // bar in the video would get smaller and bigger with it.
        ViewCompat.setOnApplyWindowInsetsListener(web, (view, insets) -> WindowInsetsCompat.CONSUMED);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !LiveStreamPlugin.isOverlayUrl(request.getUrl().toString());
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                overlayFailed = false;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame()) return;
                // Never put the browser's error page on the stream.
                overlayFailed = true;
                showNotice("Score not loading. Check the internet. Trying again…");
                main.postDelayed(retryOverlay, 5000);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (!overlayFailed) showNotice("");
            }

            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                // The system killed the page to free memory. Keep the video going.
                overlayFailed = true;
                showNotice("The score stopped. Go back and open this screen again.");
                return true;
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(WIDTH, HEIGHT));

        // Same shape as the video (16:9), centred on the screen.
        preview = new SurfaceView(this);
        preview.getHolder().addCallback(this);
        FrameLayout previewBox = new FrameLayout(this) {
            @Override
            protected void onMeasure(int widthSpec, int heightSpec) {
                int w = MeasureSpec.getSize(widthSpec);
                int h = MeasureSpec.getSize(heightSpec);
                if (w * HEIGHT > h * WIDTH) w = h * WIDTH / HEIGHT;
                else h = w * HEIGHT / WIDTH;
                super.onMeasure(
                    MeasureSpec.makeMeasureSpec(w, MeasureSpec.EXACTLY),
                    MeasureSpec.makeMeasureSpec(h, MeasureSpec.EXACTLY)
                );
            }
        };
        previewBox.addView(preview, match());
        View cover = new View(this);
        cover.setBackgroundColor(Color.BLACK);
        // Touches beside the preview stop here instead of reaching the page.
        cover.setClickable(true);
        cover.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        root.addView(cover, match());
        FrameLayout.LayoutParams centred = match();
        centred.gravity = Gravity.CENTER;
        root.addView(previewBox, centred);

        ScaleGestureDetector pinch = new ScaleGestureDetector(this, new ScaleGestureDetector.SimpleOnScaleGestureListener() {
            @Override
            public boolean onScale(@NonNull ScaleGestureDetector detector) {
                if (camera == null || !camera.isRunning()) return false;
                float zoom = camera.getZoom() * detector.getScaleFactor();
                camera.setZoom(Math.max(camera.getZoomRange().getLower(), Math.min(camera.getZoomRange().getUpper(), zoom)));
                return true;
            }
        });
        previewBox.setOnTouchListener((view, event) -> {
            pinch.onTouchEvent(event);
            if (event.getAction() == MotionEvent.ACTION_UP
                && event.getEventTime() - event.getDownTime() < 250
                && camera != null
                && camera.isRunning()) {
                camera.tapToFocus(view, event);
            }
            return true;
        });

        LinearLayout top = new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        top.addView(button("‹ Back", GREEN, v -> confirmLeave()));
        status = label();
        top.addView(status, spaced());
        scoreStatus = label();
        scoreStatus.setText("Score: connecting…");
        top.addView(scoreStatus, spaced());
        FrameLayout.LayoutParams topParams = wrap(Gravity.TOP | Gravity.START);
        root.addView(top, topParams);

        LinearLayout side = new LinearLayout(this);
        side.setOrientation(LinearLayout.VERTICAL);
        side.setGravity(Gravity.CENTER_HORIZONTAL);
        liveButton = button("Go live", RED, v -> {
            if (state == State.IDLE) askForKey();
            else confirmStop(false);
        });
        side.addView(liveButton);
        muteButton = button("Mute", GREEN, v -> toggleMute());
        side.addView(muteButton, below());
        side.addView(button("Flip", GREEN, v -> {
            if (camera != null && camera.isRunning()) camera.switchCamera();
        }), below());
        root.addView(side, wrap(Gravity.END | Gravity.CENTER_VERTICAL));

        notice = label();
        notice.setVisibility(View.GONE);
        // Below the buttons in the top row.
        FrameLayout.LayoutParams noticeParams = wrap(Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        noticeParams.topMargin = dp(68);
        root.addView(notice, noticeParams);

        setContentView(root);
        render();
    }

    private static FrameLayout.LayoutParams match() {
        return new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
    }

    private FrameLayout.LayoutParams wrap(int gravity) {
        FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            gravity
        );
        params.setMargins(dp(16), dp(16), dp(16), dp(16));
        return params;
    }

    private LinearLayout.LayoutParams spaced() {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        params.setMarginStart(dp(10));
        return params;
    }

    private LinearLayout.LayoutParams below() {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        params.topMargin = dp(12);
        return params;
    }

    private GradientDrawable pill(int color) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(24));
        shape.setStroke(dp(1), color == RED ? 0x55FFFFFF : 0x88D9B45A);
        return shape;
    }

    private Button button(String text, int color, View.OnClickListener onClick) {
        Button view = new Button(this);
        view.setText(text);
        view.setAllCaps(false);
        view.setTextColor(Color.WHITE);
        view.setTypeface(Typeface.DEFAULT_BOLD);
        view.setTextSize(14);
        view.setMinWidth(dp(84));
        view.setMinimumWidth(dp(84));
        view.setMinHeight(dp(44));
        view.setMinimumHeight(dp(44));
        view.setPadding(dp(16), 0, dp(16), 0);
        view.setStateListAnimator(null);
        view.setBackground(pill(color));
        view.setOnClickListener(onClick);
        return view;
    }

    private TextView label() {
        TextView view = new TextView(this);
        view.setTextColor(Color.WHITE);
        view.setTextSize(13);
        view.setTypeface(Typeface.DEFAULT_BOLD);
        view.setPadding(dp(14), dp(9), dp(14), dp(9));
        view.setBackground(pill(GREEN));
        return view;
    }

    private void showNotice(String text) {
        notice.setText(text);
        notice.setVisibility(text.isEmpty() ? View.GONE : View.VISIBLE);
    }

    private void render() {
        boolean idle = state == State.IDLE;
        liveButton.setText(idle ? "Go live" : "Stop");
        String text;
        switch (state) {
            case CONNECTING:
                text = "Connecting…";
                break;
            case RECONNECTING:
                text = "Connection lost. Reconnecting…";
                break;
            case LIVE:
                long s = (SystemClock.elapsedRealtime() - liveSince) / 1000;
                text = String.format(Locale.US, "● LIVE  %d:%02d:%02d   %.1f Mbps", s / 3600, s / 60 % 60, s % 60, kbps / 1000f);
                break;
            default:
                text = "Not live";
        }
        status.setText(text);
        status.setBackground(pill(state == State.LIVE ? RED : GREEN));
    }

    private final Runnable clock = new Runnable() {
        @Override
        public void run() {
            render();
            main.postDelayed(this, 1000);
        }
    };

    /** Every few seconds: ask the overlay page how the score is doing. */
    private final Runnable checkScore = new Runnable() {
        @Override
        public void run() {
            // Another screen of the app (or an ad in it) can pause the timers
            // of every web page in the app, which would freeze the score.
            web.resumeTimers();
            web.evaluateJavascript("window.__cscOverlay||null", LiveStreamActivity.this::showScoreStatus);
            main.postDelayed(this, 3000);
        }
    };

    private void showScoreStatus(String json) {
        String text = "Score: connecting…";
        boolean good = false;
        try {
            if (!overlayFailed && json != null && !"null".equals(json)) {
                JSONObject info = new JSONObject(json);
                String line = info.optString("score") + " (" + info.optString("overs") + ")";
                if (!info.optBoolean("valid", true)) {
                    text = "Link expired: scan the QR code again";
                } else {
                    switch (info.optString("status")) {
                        case "live":
                            text = "Score live: " + line;
                            good = true;
                            break;
                        case "scorer_offline":
                            text = "Scoring phone is offline";
                            break;
                        case "ended":
                            text = "Match ended";
                            break;
                        case "not_found":
                            text = "Nobody is scoring this match now";
                            break;
                        default:
                            break;
                    }
                }
            }
        } catch (JSONException e) {
            // Keep "connecting".
        }
        scoreStatus.setText(text);
        scoreStatus.setBackground(pill(good ? GREEN : ORANGE));
    }

    private void setState(State next) {
        state = next;
        render();
    }

    // ---- Stream key and leaving --------------------------------------------

    private void askForKey() {
        if (stream == null || !stream.isOnPreview()) {
            showNotice("The camera isn't ready yet.");
            return;
        }
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(24), dp(8), dp(24), 0);
        EditText input = new EditText(this);
        input.setHint("Stream key");
        input.setSingleLine(true);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        // In landscape the keyboard would otherwise cover the whole screen.
        input.setImeOptions(android.view.inputmethod.EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        String saved = StreamKeyStore.load(this);
        input.setText(saved);
        box.addView(input);
        CheckBox remember = new CheckBox(this);
        remember.setText("Remember on this phone");
        remember.setChecked(!saved.isEmpty());
        box.addView(remember);

        new AlertDialog.Builder(this)
            .setTitle("YouTube stream key")
            .setMessage("YouTube Studio → Create → Go live → Stream → copy the stream key. Keep it private.")
            .setView(box)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Go live", (dialog, which) -> {
                String key = input.getText().toString().trim();
                if (key.isEmpty()) return;
                if (remember.isChecked()) StreamKeyStore.save(this, key);
                else StreamKeyStore.clear(this);
                // A full address (another service) works too.
                endpoint = key.startsWith("rtmp://") || key.startsWith("rtmps://") ? key : YOUTUBE_SERVER + key;
                goLive();
            })
            .show();
    }

    private void confirmStop(boolean leave) {
        new AlertDialog.Builder(this)
            .setTitle("Stop the live stream?")
            .setMessage("Viewers will stop seeing the match.")
            .setNegativeButton("Keep streaming", null)
            .setPositiveButton("Stop", (dialog, which) -> {
                endLive();
                if (leave) finish();
            })
            .show();
    }

    private void confirmLeave() {
        if (state == State.IDLE) finish();
        else confirmStop(true);
    }

    private void toggleMute() {
        if (microphone == null) return;
        if (microphone.isMuted()) microphone.unMute();
        else microphone.mute();
        muteButton.setText(microphone.isMuted() ? "Unmute" : "Mute");
    }

    // ---- Camera and streaming ----------------------------------------------

    private boolean hasPermissions() {
        for (String permission : PERMISSIONS) {
            if (ContextCompat.checkSelfPermission(this, permission) != PackageManager.PERMISSION_GRANTED) return false;
        }
        return true;
    }

    @Override
    public void onRequestPermissionsResult(int code, @NonNull String[] permissions, @NonNull int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != PERMISSIONS_REQUEST) return;
        if (hasPermissions()) startCamera();
        else showNotice("Allow Camera and Microphone for this app in the phone's Settings to go live.");
    }

    private void startCamera() {
        if (!started || !surfaceReady || (stream != null && stream.isOnPreview())) return;
        if (!hasPermissions()) {
            if (!askedPermissions) {
                askedPermissions = true;
                ActivityCompat.requestPermissions(this, PERMISSIONS, PERMISSIONS_REQUEST);
            }
            return;
        }
        try {
            if (stream == null) {
                camera = new Camera2Source(this);
                microphone = new MicrophoneSource();
                stream = new GenericStream(this, this, camera, microphone);
                stream.getStreamClient().setReTries(1000);
            }
            // Rotation 0: the screen is locked to landscape.
            boolean ready =
                stream.prepareVideo(WIDTH, HEIGHT, VIDEO_BITRATE, FPS, 2, 0) &&
                stream.prepareAudio(SAMPLE_RATE, true, AUDIO_BITRATE, false, true);
            if (!ready) {
                showNotice("This phone can't stream in 720p.");
                return;
            }
            stream.startPreview(preview.getHolder().getSurface(), preview.getWidth(), preview.getHeight());
            overlay = new SurfaceFilterRender();
            stream.getGlInterface().clearFilters();
            stream.getGlInterface().addFilter(overlay);
            overlay.setScale(100f, 100f);
            overlay.setPosition(0f, 0f);
            main.removeCallbacks(paintOverlay);
            main.post(paintOverlay);
            if (resumeLive) {
                resumeLive = false;
                goLive();
            }
        } catch (RuntimeException e) {
            showNotice("The camera couldn't start. Close other camera apps and try again.");
        }
    }

    private void stopCamera() {
        main.removeCallbacks(paintOverlay);
        overlay = null;
        if (stream == null) return;
        if (state != State.IDLE) {
            endLive();
            resumeLive = !isFinishing();
        }
        if (stream.isOnPreview()) stream.stopPreview();
    }

    private void goLive() {
        try {
            bitrateAdapter = new BitrateAdapter(bitrate -> {
                if (stream != null && stream.isStreaming()) stream.setVideoBitrateOnFly(bitrate);
            });
            bitrateAdapter.setMaxBitrate(VIDEO_BITRATE + AUDIO_BITRATE);
            kbps = 0;
            showNotice("");
            stream.startStream(endpoint);
            setState(State.CONNECTING);
        } catch (RuntimeException e) {
            endLive();
            showNotice("Couldn't start the stream. Go back and try again.");
        }
    }

    private void endLive() {
        resumeLive = false;
        if (stream != null && stream.isStreaming()) stream.stopStream();
        setState(State.IDLE);
    }

    // ---- Score overlay -----------------------------------------------------

    private final Runnable retryOverlay = () -> {
        if (!isDestroyed()) web.reload();
    };

    /** Paints the overlay page into the video. */
    private final Runnable paintOverlay = new Runnable() {
        @Override
        public void run() {
            long start = SystemClock.uptimeMillis();
            SurfaceFilterRender target = overlay;
            Surface surface = target == null ? null : target.getSurface();
            if (surface != null && surface.isValid() && web.getWidth() > 0 && web.getHeight() > 0) {
                try {
                    Canvas canvas = surface.lockCanvas(null);
                    try {
                        canvas.drawColor(Color.TRANSPARENT, PorterDuff.Mode.CLEAR);
                        if (!overlayFailed) {
                            // Always exactly as big as the video.
                            canvas.scale((float) canvas.getWidth() / web.getWidth(), (float) canvas.getHeight() / web.getHeight());
                            canvas.translate(-web.getScrollX(), -web.getScrollY());
                            web.draw(canvas);
                        }
                    } finally {
                        surface.unlockCanvasAndPost(canvas);
                    }
                } catch (RuntimeException e) {
                    // The video surface went away in between (camera restarted).
                }
            }
            // Leave at least half the time free for the rest of the screen.
            long cost = SystemClock.uptimeMillis() - start;
            main.postDelayed(this, Math.max(OVERLAY_FRAME_MS - cost, cost));
        }
    };

    // ---- Phone temperature -------------------------------------------------

    private void watchTemperature() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return;
        thermalListener = level -> {
            if (level >= PowerManager.THERMAL_STATUS_SEVERE) {
                showNotice("The phone is very hot. Move it to the shade.");
            }
        };
        ((PowerManager) getSystemService(Context.POWER_SERVICE)).addThermalStatusListener(getMainExecutor(), thermalListener);
    }

    // ---- Lifecycle ---------------------------------------------------------

    @Override
    protected void onStart() {
        super.onStart();
        if (web == null) return;
        started = true;
        web.onResume();
        main.post(clock);
        main.post(checkScore);
        startCamera();
    }

    @Override
    protected void onStop() {
        super.onStop();
        started = false;
        main.removeCallbacks(clock);
        main.removeCallbacks(checkScore);
        if (web == null) return;
        stopCamera();
        web.onPause();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        main.removeCallbacksAndMessages(null);
        if (stream != null) stream.release();
        if (thermalListener != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ((PowerManager) getSystemService(Context.POWER_SERVICE)).removeThermalStatusListener(thermalListener);
        }
        if (web != null) {
            ((ViewGroup) web.getParent()).removeView(web);
            web.destroy();
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && web != null) hideSystemBars();
    }

    @Override
    public void surfaceCreated(@NonNull SurfaceHolder holder) {}

    @Override
    public void surfaceChanged(@NonNull SurfaceHolder holder, int format, int width, int height) {
        surfaceReady = true;
        if (stream != null && stream.isOnPreview()) stream.getGlInterface().setPreviewResolution(width, height);
        else startCamera();
    }

    @Override
    public void surfaceDestroyed(@NonNull SurfaceHolder holder) {
        surfaceReady = false;
        stopCamera();
    }

    // ---- Connection events (the library calls these on the main thread) -----

    @Override
    public void onConnectionStarted(@NonNull String url) {}

    @Override
    public void onConnectionSuccess() {
        if (state == State.IDLE) return;
        if (state == State.CONNECTING) liveSince = SystemClock.elapsedRealtime();
        setState(State.LIVE);
    }

    @Override
    public void onConnectionFailed(@NonNull String reason) {
        if (state == State.IDLE || stream == null) return;
        // Refused straight away: usually a wrong key. While live: keep trying,
        // mobile internet at a ground comes and goes.
        boolean refused =
            state == State.CONNECTING || SystemClock.elapsedRealtime() - liveSince < REFUSED_WITHIN_MS;
        if (!refused && stream.getStreamClient().reTry(5000, reason)) {
            setState(State.RECONNECTING);
            return;
        }
        endLive();
        showNotice("Couldn't connect. Check the internet and the stream key.");
    }

    @Override
    public void onNewBitrate(long bitrate) {
        kbps = bitrate / 1000;
        if (bitrateAdapter != null && stream != null) {
            bitrateAdapter.adaptBitrate(bitrate, stream.getStreamClient().hasCongestion());
        }
    }

    @Override
    public void onDisconnect() {}

    @Override
    public void onAuthError() {
        endLive();
        showNotice("The stream key was refused.");
    }

    @Override
    public void onAuthSuccess() {}
}
