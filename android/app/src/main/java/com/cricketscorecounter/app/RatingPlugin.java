package com.cricketscorecounter.mobile;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

/**
 * Google Play's own rating pop-up. Google decides whether it really shows and
 * never says so: "ask" only tells that it is over. When to ask is decided in
 * src/utils/askForRating.ts.
 */
@CapacitorPlugin(name = "Rating")
public class RatingPlugin extends Plugin {

    @PluginMethod
    public void ask(PluginCall call) {
        ReviewManager manager = ReviewManagerFactory.create(getContext());
        manager.requestReviewFlow().addOnCompleteListener(request -> {
            if (!request.isSuccessful() || getActivity() == null || getActivity().isFinishing()) {
                call.reject("The rating pop-up is not available");
                return;
            }
            manager.launchReviewFlow(getActivity(), request.getResult()).addOnCompleteListener(done -> call.resolve());
        });
    }
}
