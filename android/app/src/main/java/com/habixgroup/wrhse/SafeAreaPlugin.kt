package com.habixgroup.wrhse

import android.view.View
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Feeds the real Android window insets into CSS, and shrinks the WebView
 * when the soft keyboard opens.
 *
 * Why this has to exist at all: MainActivity lays the window out
 * edge-to-edge (mandatory anyway at targetSdk 35+, where Android ignores
 * any attempt to opt out), so the WebView spans the whole screen with the
 * status bar and the gesture/nav bar painted on top of it. Nothing in
 * Capacitor 8 tells the web layer where those bars are -- there is no
 * inset handling in Bridge/BridgeActivity at all -- and Android's WebView
 * does not populate `env(safe-area-inset-*)` for system bars either (it
 * only ever reflects a display cutout, and only in some configurations).
 * Left alone, the navbar renders underneath the clock and the footer
 * underneath the gesture pill.
 *
 * So the insets are read natively and published to the document as CSS
 * custom properties, in CSS px:
 *
 *   --sat / --sar / --sab / --sal   system bars + display cutout
 *   --kb                            soft keyboard height above the nav bar
 *
 * app.scss defines these with `env(safe-area-inset-*)` fallbacks, so the
 * exact same stylesheets keep working unchanged in a browser and on iOS,
 * where `env()` genuinely is populated -- this only overrides them where
 * they'd otherwise be wrong.
 *
 * The keyboard is handled by resizing rather than by a CSS variable.
 * Capacitor 8's Keyboard plugin left `setResizeMode` unimplemented on
 * Android, and `android:windowSoftInputMode="adjustResize"` stops having
 * any effect the moment the window is edge-to-edge -- so the IME inset is
 * applied here as bottom padding on the WebView's parent. That keeps
 * `100dvh`, sticky footers and "scroll the focused input into view" all
 * behaving the way they do in a normal browser, instead of the keyboard
 * silently covering the bottom third of a checkout form.
 */
@CapacitorPlugin(name = "SafeArea")
class SafeAreaPlugin : Plugin() {

    private var top = 0
    private var right = 0
    private var bottom = 0
    private var left = 0
    private var keyboard = 0

    override fun load() {
        super.load()
        val webView = bridge.webView
        // The CoordinatorLayout from capacitor_bridge_layout_main. Padding
        // the parent (rather than the WebView itself) is what actually
        // resizes the web viewport: the WebView is match_parent inside it.
        val host = webView.parent as? View ?: webView

        ViewCompat.setOnApplyWindowInsetsListener(host) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout(),
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val density = view.resources.displayMetrics.density

            // The IME draws over the navigation bar, so the part of it that
            // actually steals layout space is whatever exceeds the nav bar.
            val imeOverlap = max(0, ime.bottom - bars.bottom)

            // Shrink the web viewport by the full IME inset while it's up.
            view.setPadding(0, 0, 0, ime.bottom)

            top = (bars.top / density).roundToInt()
            right = (bars.right / density).roundToInt()
            left = (bars.left / density).roundToInt()
            // While the keyboard is up the WebView's bottom edge sits above
            // the nav bar already (see the padding above), so there is no
            // longer anything down there for the web layer to avoid.
            bottom = if (imeOverlap > 0) 0 else (bars.bottom / density).roundToInt()
            keyboard = (imeOverlap / density).roundToInt()

            publish()

            // Returned rather than WindowInsetsCompat.CONSUMED, so the
            // platform still treats the insets as live. Consuming them here
            // would be wrong: the padding above is a layout response to the
            // keyboard, not a claim that nothing else in the window needs to
            // know where the system bars are.
            insets
        }

        ViewCompat.requestApplyInsets(host)
    }

    /**
     * Called by native.js once the document exists. load() above fires
     * before the first page has been laid out, so the very first
     * publish() lands in a WebView with no `document` to write to --
     * this is how the web layer picks the values back up on boot.
     */
    @PluginMethod
    fun getInsets(call: PluginCall) {
        call.resolve(insetsAsJson())
    }

    private fun insetsAsJson(): JSObject = JSObject().apply {
        put("top", top)
        put("right", right)
        put("bottom", bottom)
        put("left", left)
        put("keyboard", keyboard)
    }

    private fun publish() {
        notifyListeners("safeAreaChanged", insetsAsJson())
    }
}
