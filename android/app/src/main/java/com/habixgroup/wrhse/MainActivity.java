package com.habixgroup.wrhse;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Must be registered before super.onCreate() — that's what actually
        // initializes Capacitor's Bridge and its plugin list.
        registerPlugin(MwaPlugin.class);
        registerPlugin(SafeAreaPlugin.class);
        super.onCreate(savedInstanceState);
        enableEdgeToEdge();
    }

    /**
     * Lays the WebView out behind the status bar and the navigation /
     * gesture bar, with both drawn transparent over it.
     *
     * This is not really optional any more: the app targets SDK 36, and
     * from Android 15 (SDK 35) onwards the platform enforces edge-to-edge
     * regardless — `windowOptOutEdgeToEdgeEnforcement` is honoured only for
     * apps targeting exactly 35, and is ignored at 36. Doing it explicitly
     * means the same layout on Android 7 through 16 rather than "inset on
     * old devices, edge-to-edge on new ones", and it's what makes
     * SafeAreaPlugin's inset variables meaningful in the first place.
     */
    private void enableEdgeToEdge() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);

        // No-ops from Android 15 on (the bars are unconditionally
        // transparent there), but this is what makes pre-15 devices match.
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            // Let content extend into the cutout region in portrait, rather
            // than letterboxing the whole app below the notch. SafeArea's
            // --sat already includes the cutout, so nothing readable ends up
            // underneath it.
            //
            // Read-modify-setAttributes rather than mutating the object
            // getAttributes() hands back: that object is the window's live
            // LayoutParams, and changing a field on it does not by itself
            // tell the window anything changed.
            WindowManager.LayoutParams params = getWindow().getAttributes();
            params.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(params);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            // Android's automatic translucent scrim behind the gesture bar.
            // The app paints its own (white) background all the way down, so
            // the scrim would just show up as a grey band along the bottom.
            getWindow().setNavigationBarContrastEnforced(false);
            getWindow().setStatusBarContrastEnforced(false);
        }

        // WRHSE's chrome is white, so the system icons have to be dark to be
        // legible on it. The StatusBar plugin's `style: 'LIGHT'` config says
        // the same thing; this sets it before the first frame, so the icons
        // are never briefly white-on-white during startup.
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setAppearanceLightStatusBars(true);
        controller.setAppearanceLightNavigationBars(true);
    }
}
