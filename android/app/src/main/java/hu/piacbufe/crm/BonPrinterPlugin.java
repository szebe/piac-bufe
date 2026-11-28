package hu.piacbufe.crm;

import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;

/**
 * Konyhai bonnyomtató: ESC/POS bájtokat küld a hálózati (Wi-Fi / LAN) nyomtatónak, nyers TCP-n (alapból 9100-as port).
 * A böngésző ezt nem tudja, ezért kell ez a kis natív rész. JS: Capacitor.Plugins.BonPrinter.print({host, port, data})
 * ahol data = base64 kódolt ESC/POS bájtsor.
 */
@CapacitorPlugin(name = "BonPrinter")
public class BonPrinterPlugin extends Plugin {

    @PluginMethod
    public void print(final PluginCall call) {
        final String host = call.getString("host", "");
        final int port = call.getInt("port", 9100);
        final String data = call.getString("data", "");
        final int timeout = call.getInt("timeout", 5000);
        if (host == null || host.trim().isEmpty()) { call.reject("Nincs megadva a nyomtató IP-címe."); return; }
        if (data == null || data.isEmpty()) { call.reject("Üres bon."); return; }
        new Thread(() -> {
            Socket s = new Socket();
            try {
                byte[] bytes = Base64.decode(data, Base64.DEFAULT);
                s.connect(new InetSocketAddress(host.trim(), port), timeout);
                s.setSoTimeout(timeout);
                OutputStream out = s.getOutputStream();
                out.write(bytes);
                out.flush();
                // a nyomtatónak idő kell, hogy beolvassa, mielőtt bontjuk a kapcsolatot
                try { Thread.sleep(300); } catch (InterruptedException ignored) {}
                JSObject r = new JSObject();
                r.put("ok", true);
                r.put("bytes", bytes.length);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("A nyomtató nem érhető el (" + host + ":" + port + "): " + e.getMessage());
            } finally {
                try { s.close(); } catch (Exception ignored) {}
            }
        }).start();
    }
}
