package hu.piacbufe.crm;

import android.app.Activity;
import android.view.WindowManager;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * A kijelző fényerejének állítása csak erre az appra (ablakra): tétlenségkor minimum, érintésre vissza.
 * JS: Capacitor.Plugins.Screen.setBrightness({value})  – value 0..1, vagy -1 = a rendszer beállítása.
 */
@CapacitorPlugin(name = "Screen")
public class ScreenPlugin extends Plugin {
    @PluginMethod
    public void setBrightness(final PluginCall call) {
        final Activity a = getActivity();
        if (a == null) { call.reject("Nincs aktív ablak."); return; }
        Double v = call.getDouble("value", -1.0);
        final float val = (v == null || v < 0) ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : (float) Math.max(0.01, Math.min(1.0, v));
        a.runOnUiThread(() -> {
            try {
                WindowManager.LayoutParams lp = a.getWindow().getAttributes();
                lp.screenBrightness = val;
                a.getWindow().setAttributes(lp);
                call.resolve();
            } catch (Exception e) { call.reject("Nem sikerült a fényerőt állítani: " + e.getMessage()); }
        });
    }
}
