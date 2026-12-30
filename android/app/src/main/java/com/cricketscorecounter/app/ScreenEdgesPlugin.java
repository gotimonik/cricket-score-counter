package com.cricketscorecounter.mobile;

import android.view.View;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * From Android 15 the app is drawn behind the phone's own bars (time and
 * battery, camera hole, back / home buttons). This tells the page how much of
 * its top and bottom they cover, in CSS pixels; 0 on older phones, where the
 * app ends at the bars. Used by src/utils/screenEdges.ts.
 */
@CapacitorPlugin(name = "ScreenEdges")
public class ScreenEdgesPlugin extends Plugin {

    private double top = 0;
    private double bottom = 0;

    @Override
    public void load() {
        View web = getBridge().getWebView();
        ViewCompat.setOnApplyWindowInsetsListener(web, (view, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            float density = view.getResources().getDisplayMetrics().density;
            double newTop = Math.ceil(bars.top / density);
            double newBottom = Math.ceil(bars.bottom / density);
            if (newTop != top || newBottom != bottom) {
                top = newTop;
                bottom = newBottom;
                notifyListeners("change", edges());
            }
            // The web view still gets them for its own use (the keyboard).
            return ViewCompat.onApplyWindowInsets(view, insets);
        });
        web.post(() -> ViewCompat.requestApplyInsets(web));
    }

    private JSObject edges() {
        JSObject result = new JSObject();
        result.put("top", top);
        result.put("bottom", bottom);
        return result;
    }

    @PluginMethod
    public void get(PluginCall call) {
        call.resolve(edges());
    }

    /** Asks Android to say it again: the ad banner only moves above the phone's buttons when it does. */
    @PluginMethod
    public void refresh(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            ViewCompat.requestApplyInsets(getActivity().getWindow().getDecorView());
            call.resolve();
        });
    }
}
