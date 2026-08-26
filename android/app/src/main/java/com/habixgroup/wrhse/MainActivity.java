package com.habixgroup.wrhse;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Must be registered before super.onCreate() — that's what actually
        // initializes Capacitor's Bridge and its plugin list.
        registerPlugin(MwaPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
