package hu.piacbufe.crm;

import android.Manifest;
import android.app.Activity;
import android.app.ActivityManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.net.Uri;
import android.provider.Settings;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.telecom.TelecomManager;
import android.telephony.PhoneStateListener;
import android.telephony.TelephonyCallback;
import android.telephony.TelephonyManager;
import android.view.WindowManager;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Bejövő telefonhívás jelzése az app felett (SIM-kártyás tablet a pultnál).
 * Ha az app van előtérben, az Android csak egy kis sávot mutat a hívásról – elsötétített kijelzőn ez szinte láthatatlan.
 * Ez a bővítmény figyeli a hívásállapotot, csörgéskor visszaállítja a fényerőt, és szól a JS-nek, ami nagy
 * „Fogadás / Elutasítás” ablakot mutat.
 * JS: Capacitor.Plugins.Call.status() → {sim, granted}; .enable() (engedélykérés); .answer(); .reject(); .showCallScreen()
 * Esemény: "callState" {state: "ringing" | "offhook" | "idle"}
 */
@CapacitorPlugin(
    name = "Call",
    permissions = {
        @Permission(alias = "phone", strings = { Manifest.permission.READ_PHONE_STATE }),
        @Permission(alias = "answer", strings = { Manifest.permission.ANSWER_PHONE_CALLS })
    }
)
public class CallPlugin extends Plugin {
    private Object listener; // TelephonyCallback (Android 12+) vagy PhoneStateListener
    private String last = "idle";
    private long answeredAt = 0; // az appból fogadott hívás ideje – utána az app maradjon elöl (rendelésfelvétel)
    private boolean rang = false;  // csörgött → a felvett hívás bejövő (kimenő hívásnál nem hozzuk előre az appot)

    @Override
    public void load() { startListening(); }

    private boolean has(String perm) {
        return ContextCompat.checkSelfPermission(getContext(), perm) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasSim() {
        try {
            if (!getContext().getPackageManager().hasSystemFeature(PackageManager.FEATURE_TELEPHONY)) return false;
            TelephonyManager tm = (TelephonyManager) getContext().getSystemService(Context.TELEPHONY_SERVICE);
            return tm != null && tm.getSimState() == TelephonyManager.SIM_STATE_READY;
        } catch (Exception e) { return false; }
    }

    private boolean canAnswer() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && has(Manifest.permission.ANSWER_PHONE_CALLS);
    }

    private void onState(int st) {
        final String s = st == TelephonyManager.CALL_STATE_RINGING ? "ringing" : st == TelephonyManager.CALL_STATE_OFFHOOK ? "offhook" : "idle";
        if (s.equals(last)) return;
        last = s;
        if ("ringing".equals(s)) {
            // csörgéskor azonnal vissza a rendes fényerő (ne várjon a JS-re)
            final Activity a = getActivity();
            if (a != null) a.runOnUiThread(() -> {
                try {
                    WindowManager.LayoutParams lp = a.getWindow().getAttributes();
                    lp.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
                    a.getWindow().setAttributes(lp);
                } catch (Exception ignored) {}
            });
        }
        if ("ringing".equals(s)) rang = true;
        // bejövő hívás felvétele után (akár az app, akár a telefon zöld gombjával) a telefon-app előrehozza a saját
        // teljes képernyős hívásablakát – ilyenkor többször is visszahozzuk a rendelő appot
        if ("offhook".equals(s) && (rang || System.currentTimeMillis() - answeredAt < 5000)) {
            Handler h = new Handler(Looper.getMainLooper());
            for (int ms : new int[]{ 300, 800, 1500, 2500, 4000 }) h.postDelayed(this::bringToFront, ms);
        }
        // bejövő hívás felvételekor rögtön kihangosít (nagy tablet, nem tesszük fülhöz) – a telefon-app
        // a felvételkor visszaállíthatja, ezért többször is beállítjuk
        if ("offhook".equals(s) && rang && autoSpeaker()) {
            Handler h = new Handler(Looper.getMainLooper());
            for (int ms : new int[]{ 200, 700, 1500, 3000 }) h.postDelayed(() -> setSpeaker(true), ms);
        }
        if ("idle".equals(s)) { answeredAt = 0; rang = false; }
        JSObject o = new JSObject();
        o.put("state", s);
        notifyListeners("callState", o, true);
    }

    @SuppressWarnings("deprecation")
    private void startListening() {
        if (listener != null || !has(Manifest.permission.READ_PHONE_STATE)) return;
        try {
            TelephonyManager tm = (TelephonyManager) getContext().getSystemService(Context.TELEPHONY_SERVICE);
            if (tm == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                CallCb cb = new CallCb();
                tm.registerTelephonyCallback(ContextCompat.getMainExecutor(getContext()), cb);
                listener = cb;
            } else {
                PhoneStateListener l = new PhoneStateListener() {
                    @Override public void onCallStateChanged(int state, String nr) { onState(state); }
                };
                tm.listen(l, PhoneStateListener.LISTEN_CALL_STATE);
                listener = l;
            }
        } catch (Exception ignored) {}
    }

    /** Ha a telefon-app a fogadás után előrehozná a saját hívásképernyőjét, visszahozzuk a büfé appot (rendelésfelvétel hívás közben). */
    private void bringToFront() {
        final Activity a = getActivity();
        if (a == null || a.hasWindowFocus()) return;
        try {
            ActivityManager am = (ActivityManager) a.getSystemService(Context.ACTIVITY_SERVICE);
            if (am != null) am.moveTaskToFront(a.getTaskId(), 0);
        } catch (Exception ignored) {}
        try {
            Intent i = new Intent(a, MainActivity.class);
            i.addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_NEW_TASK);
            a.startActivity(i);
        } catch (Exception ignored) {}
    }

    private SharedPreferences prefs() { return getContext().getSharedPreferences("pbcall", Context.MODE_PRIVATE); }
    private boolean autoSpeaker() { return prefs().getBoolean("autoSpeaker", true); }

    @SuppressWarnings("deprecation")
    private boolean isSpeaker() {
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                AudioDeviceInfo d = am.getCommunicationDevice();
                if (d != null) return d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER;
            }
            return am.isSpeakerphoneOn();
        } catch (Exception e) { return false; }
    }

    @SuppressWarnings("deprecation")
    private void setSpeaker(boolean on) {
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (on) {
                    for (AudioDeviceInfo d : am.getAvailableCommunicationDevices())
                        if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) { am.setCommunicationDevice(d); break; }
                } else am.clearCommunicationDevice();
            }
            am.setSpeakerphoneOn(on);
        } catch (Exception ignored) {}
    }

    /** Hangszóró be/ki hívás közben. {on: true|false} → {on} (a tényleges állapot) */
    @PluginMethod
    public void speaker(PluginCall call) {
        setSpeaker(call.getBoolean("on", true));
        new Handler(Looper.getMainLooper()).postDelayed(() -> { JSObject o = new JSObject(); o.put("on", isSpeaker()); call.resolve(o); }, 300);
    }

    /** Bejövő hívás felvétele rögtön kihangosítva (alapból BE). {on} */
    @PluginMethod
    public void setAutoSpeaker(PluginCall call) {
        prefs().edit().putBoolean("autoSpeaker", call.getBoolean("on", true)).apply();
        call.resolve(statusObj());
    }

    private class CallCb extends TelephonyCallback implements TelephonyCallback.CallStateListener {
        @Override public void onCallStateChanged(int state) { onState(state); }
    }

    private JSObject statusObj() {
        JSObject o = new JSObject();
        o.put("sim", hasSim());
        o.put("granted", has(Manifest.permission.READ_PHONE_STATE));
        o.put("canAnswer", canAnswer());
        o.put("state", last);
        o.put("autoSpeaker", autoSpeaker());
        o.put("speaker", isSpeaker());
        // „Megjelenítés más alkalmazások felett”: enélkül az Android nem engedi a háttérből visszahozni az appot
        o.put("front", Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(getContext()));
        return o;
    }

    @PluginMethod
    public void status(PluginCall call) { call.resolve(statusObj()); }

    @PluginMethod
    public void enable(PluginCall call) {
        boolean phoneOk = getPermissionState("phone") == PermissionState.GRANTED;
        boolean answerOk = Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getPermissionState("answer") == PermissionState.GRANTED;
        if (phoneOk && answerOk) { startListening(); call.resolve(statusObj()); return; }
        String[] aliases = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O ? new String[]{ "phone", "answer" } : new String[]{ "phone" };
        requestPermissionForAliases(aliases, call, "permDone");
    }

    @PermissionCallback
    private void permDone(PluginCall call) {
        startListening();
        call.resolve(statusObj());
    }

    @SuppressWarnings({"deprecation", "MissingPermission"})
    @PluginMethod
    public void answer(PluginCall call) {
        try {
            if (!canAnswer()) { call.reject("Nincs engedély a hívás fogadására."); return; }
            TelecomManager t = (TelecomManager) getContext().getSystemService(Context.TELECOM_SERVICE);
            answeredAt = System.currentTimeMillis();
            t.acceptRingingCall();
            call.resolve();
        } catch (Exception e) { call.reject("Nem sikerült fogadni: " + e.getMessage()); }
    }

    @SuppressWarnings({"deprecation", "MissingPermission"})
    @PluginMethod
    public void reject(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P || !canAnswer()) { call.reject("Itt nem lehet elutasítani."); return; }
            TelecomManager t = (TelecomManager) getContext().getSystemService(Context.TELECOM_SERVICE);
            t.endCall();
            call.resolve();
        } catch (Exception e) { call.reject("Nem sikerült elutasítani: " + e.getMessage()); }
    }

    /** A „Megjelenítés más alkalmazások felett” beállítás megnyitása ennél az appnál. */
    @PluginMethod
    public void openFrontSettings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            try {
                Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                call.resolve();
            } catch (Exception e2) { call.reject("Nem sikerült megnyitni a beállítást."); }
        }
    }

    /** A rendszer saját hívásképernyője – csak külön gombra (hangszóró, bontás stb.). */
    @SuppressWarnings("MissingPermission")
    @PluginMethod
    public void showCallScreen(PluginCall call) {
        try {
            TelecomManager t = (TelecomManager) getContext().getSystemService(Context.TELECOM_SERVICE);
            if (has(Manifest.permission.READ_PHONE_STATE)) t.showInCallScreen(false);
            call.resolve();
        } catch (Exception e) { call.reject("Nem sikerült megnyitni: " + e.getMessage()); }
    }
}
