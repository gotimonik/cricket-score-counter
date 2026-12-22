package com.cricketscorecounter.mobile;

import android.content.Intent;
import android.net.Uri;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** "Go live from this phone" in the share sheet: opens the camera screen. */
@CapacitorPlugin(name = "LiveStream")
public class LiveStreamPlugin extends Plugin {

    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("overlayUrl", "");
        if (!isOverlayUrl(url)) {
            call.reject("Not a stream overlay link");
            return;
        }
        Intent intent = new Intent(getContext(), LiveStreamActivity.class);
        intent.putExtra(LiveStreamActivity.EXTRA_OVERLAY_URL, url);
        getActivity().startActivity(intent);
        call.resolve();
    }

    /** Only our own overlay page may be drawn on someone's stream. */
    static boolean isOverlayUrl(String value) {
        if (value == null) return false;
        Uri uri = Uri.parse(value);
        String host = uri.getHost();
        String path = uri.getPath();
        return "https".equals(uri.getScheme())
            && host != null
            && (host.equals("cricket-score-counter.com") || host.endsWith(".cricket-score-counter.com"))
            && path != null
            && path.startsWith("/overlay/");
    }
}
