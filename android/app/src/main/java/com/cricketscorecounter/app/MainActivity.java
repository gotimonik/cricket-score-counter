package com.cricketscorecounter.mobile;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;
import com.codetrixstudio.capacitor.GoogleAuth.GoogleAuth;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Own plugins have to be registered before the bridge starts.
        registerPlugin(LiveStreamPlugin.class);
        registerPlugin(PushSetupPlugin.class);
        super.onCreate(savedInstanceState);

        registerPlugin(GoogleAuth.class);
    }
}
